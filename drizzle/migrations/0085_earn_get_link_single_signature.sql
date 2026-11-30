DROP FUNCTION public.fn_earn_get_link(text, text, text);
CREATE OR REPLACE FUNCTION public.fn_earn_get_link(p_business_slug text, p_name text, p_email text, p_phone text DEFAULT NULL)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE b public.businesses%ROWTYPE; r public.referrers%ROWTYPE; e text; n text := btrim(coalesce(p_name, ''));
        ph text := nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), ''); created boolean := false; hdrs json; owned boolean := public.fn_email_owned();
BEGIN
  SELECT x.* INTO b FROM public.businesses x
   WHERE x.slug = lower(btrim(p_business_slug)) AND coalesce(x.show_on_earn, true)
     AND EXISTS (SELECT 1 FROM public.fn_directory_business_rows() d WHERE d.slug = x.slug AND d.has_reward)
   LIMIT 1;
  IF b.id IS NULL THEN RAISE EXCEPTION 'not_on_earn'; END IF;
  BEGIN hdrs := current_setting('request.headers', true)::json; EXCEPTION WHEN others THEN hdrs := NULL; END;
  IF NOT owned AND hdrs IS NOT NULL AND public.fn_bot_reason(hdrs->>'user-agent', coalesce(hdrs->>'referer', 'x')) IS NOT NULL THEN RAISE EXCEPTION 'rate_limited'; END IF;
  IF NOT public.fn_rate_bucket_hit('earn_ip:' || public.fn_request_bucket(), interval '1 hour', 10) OR NOT public.fn_rate_bucket_hit('earn_global', interval '1 hour', 300) THEN RAISE EXCEPTION 'rate_limited'; END IF;
  IF owned THEN SELECT lower(email) INTO e FROM auth.users WHERE id = auth.uid(); ELSE e := lower(btrim(coalesce(p_email, ''))); END IF;
  IF e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}$' OR length(e) > 254 THEN RAISE EXCEPTION 'invalid_email'; END IF;
  IF ph IS NOT NULL AND length(ph) NOT BETWEEN 7 AND 20 THEN RAISE EXCEPTION 'invalid_phone'; END IF;
  SELECT * INTO r FROM public.referrers WHERE business_id = b.id AND lower(email) = e LIMIT 1;
  IF r.id IS NULL THEN
    IF owned AND length(n) < 2 THEN n := coalesce(nullif(split_part(e, '@', 1), ''), 'Referrer'); END IF;
    IF length(n) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'invalid_name'; END IF;
    r := public.fn_upsert_referrer(b.id, n, e, ph); created := true;
  END IF;
  -- One email with the link and the private referrals page. Never sent to suppressed addresses.
  IF NOT EXISTS (SELECT 1 FROM public.suppressed_emails WHERE email = e) THEN
    BEGIN
      PERFORM public.enqueue_email('transactional_emails', jsonb_build_object(
        'to', e, 'from', 'Revvin <info@revvin.co>', 'reply_to', 'info@revvin.co',
        'subject', left('Your referral link for ' || b.name, 200),
        'text', 'Your personal referral link for ' || b.name || ': https://revvin.co/r/' || b.slug || '?ref=' || r.token
                || E'\n\nShare it with anyone who needs the work. ' || b.name || ' pays you directly when the job closes. Revvin tracks it and takes no cut.'
                || E'\n\nFollow every referral you send: https://revvin.co/me (sign in with this email, no password).',
        'html', '<p>Your personal referral link for ' || public.fn_directory_html(b.name) || ': <a href="https://revvin.co/r/' || b.slug || '?ref=' || r.token || '">https://revvin.co/r/' || b.slug || '?ref=' || r.token || '</a></p>'
                || '<p>Share it with anyone who needs the work. ' || public.fn_directory_html(b.name) || ' pays you directly when the job closes. Revvin tracks it and takes no cut.</p>'
                || '<p><a href="https://revvin.co/me">Follow every referral you send</a> (sign in with this email, no password).</p>',
        'purpose', 'transactional', 'label', 'earn_link',
        'queued_at', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'idempotency_key', 'earn_link:' || r.id::text || ':' || to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD'),
        'message_id', gen_random_uuid()::text));
    EXCEPTION WHEN OTHERS THEN
      IF NOT (owned OR created) THEN RAISE EXCEPTION 'email_unavailable'; END IF;
    END;
  ELSIF NOT (owned OR created) THEN
    RAISE EXCEPTION 'email_unavailable';
  END IF;
  -- A new record has no history, so its link is shown at once. An existing one goes to the inbox only.
  IF owned OR created THEN RETURN r.token; END IF;
  RETURN NULL;
END $function$;
REVOKE ALL ON FUNCTION public.fn_earn_get_link(text, text, text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.fn_earn_get_link(text, text, text, text) TO anon, authenticated, service_role;