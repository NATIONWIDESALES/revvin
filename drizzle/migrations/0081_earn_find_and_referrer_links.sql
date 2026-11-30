CREATE OR REPLACE FUNCTION public.fn_paid_reward_count(p_business_id uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT count(*)::int FROM public.rewards w
    JOIN public.leads l ON l.id = w.lead_id
    JOIN public.businesses b ON b.id = w.business_id
   WHERE w.business_id = p_business_id AND w.status = 'paid'
     AND NOT coalesce(b.is_demo, false) AND NOT coalesce(b.is_internal, false)
     AND coalesce(l.lead_source, 'public_page') NOT IN ('test', 'demo', 'sample')
$function$;
REVOKE ALL ON FUNCTION public.fn_paid_reward_count(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_paid_reward_count(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.fn_earn_find(p_lat double precision, p_lng double precision, p_category text DEFAULT NULL, p_limit integer DEFAULT 30)
 RETURNS TABLE(slug text, name text, category text, city text, region text, lat double precision, lng double precision, reward_text text, reward_trigger text, is_verified boolean, paid_rewards integer, distance_km double precision)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE cat text := nullif(btrim(coalesce(p_category, '')), ''); lim int := least(greatest(coalesce(p_limit, 30), 1), 60);
BEGIN
  IF p_lat IS NULL OR p_lng IS NULL OR p_lat NOT BETWEEN -90 AND 90 OR p_lng NOT BETWEEN -180 AND 180 OR length(coalesce(cat, '')) > 60 THEN RAISE EXCEPTION 'invalid_filter'; END IF;
  RETURN QUERY
  SELECT * FROM (
    SELECT r.slug, r.name, r.category, r.city, r.region, r.lat, r.lng, r.reward_text,
           left(nullif(btrim(coalesce(b.offer_trigger, '')), ''), 120),
           r.is_verified, public.fn_paid_reward_count(b.id),
           6371 * 2 * asin(least(1, sqrt(power(sin(radians(r.lat - p_lat) / 2), 2)
             + cos(radians(p_lat)) * cos(radians(r.lat)) * power(sin(radians(r.lng - p_lng) / 2), 2)))) AS km
      FROM public.fn_directory_business_rows() r
      JOIN public.businesses b ON b.slug = r.slug
     WHERE r.has_reward AND NOT public.fn_directory_regulated(r.category) AND coalesce(b.show_on_earn, true)
       AND r.lat IS NOT NULL AND r.lng IS NOT NULL
       AND (cat IS NULL OR lower(r.category) = lower(cat))
  ) x
  WHERE x.km <= 80
  ORDER BY x.km, x.name
  LIMIT lim;
END $function$;
REVOKE ALL ON FUNCTION public.fn_earn_find(double precision, double precision, text, integer) FROM public;
GRANT EXECUTE ON FUNCTION public.fn_earn_find(double precision, double precision, text, integer) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_business_trust(p_slug text)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT json_build_object('verified', r.is_verified, 'paid_rewards', public.fn_paid_reward_count(b.id),
                           'reward_trigger', CASE WHEN r.has_reward THEN left(nullif(btrim(coalesce(b.offer_trigger, '')), ''), 120) END)
    FROM public.fn_directory_business_rows() r JOIN public.businesses b ON b.slug = r.slug
   WHERE r.slug = lower(btrim(p_slug)) LIMIT 1
$function$;
REVOKE ALL ON FUNCTION public.fn_business_trust(text) FROM public;
GRANT EXECUTE ON FUNCTION public.fn_business_trust(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_earn_get_link(p_business_slug text, p_name text, p_email text, p_phone text)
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

CREATE OR REPLACE FUNCTION public.fn_earn_get_link(p_business_slug text, p_name text, p_email text)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$ SELECT public.fn_earn_get_link(p_business_slug, p_name, p_email, NULL::text) $function$;