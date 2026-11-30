CREATE OR REPLACE FUNCTION public.fn_create_business_invite(p_listing_slug text, p_name text, p_city text, p_email text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE lid uuid; lname text; lcity text; e text; c text; nm text := left(nullif(btrim(coalesce(p_name, '')), ''), 120); ct text := left(nullif(btrim(coalesce(p_city, '')), ''), 80); hdrs json; owned boolean := public.fn_email_owned();
BEGIN
  BEGIN hdrs := current_setting('request.headers', true)::json; EXCEPTION WHEN others THEN hdrs := NULL; END;
  IF hdrs IS NOT NULL AND public.fn_bot_reason(hdrs->>'user-agent', coalesce(hdrs->>'referer', 'x')) IS NOT NULL THEN RAISE EXCEPTION 'rate_limited'; END IF;
  IF NOT public.fn_rate_bucket_hit('invite_ip:' || public.fn_request_bucket(), interval '1 hour', 20) OR NOT public.fn_rate_bucket_hit('invite_global', interval '1 hour', 500) THEN RAISE EXCEPTION 'rate_limited'; END IF;
  IF nullif(btrim(coalesce(p_listing_slug, '')), '') IS NOT NULL THEN
    SELECT id, name, city INTO lid, lname, lcity FROM public.directory_listings WHERE slug = lower(btrim(p_listing_slug)) LIMIT 1;
    IF lid IS NULL THEN RAISE EXCEPTION 'listing_not_found'; END IF;
    nm := lname; ct := coalesce(lcity, ct);
  END IF;
  IF nm IS NULL OR length(nm) < 2 THEN RAISE EXCEPTION 'invalid_name'; END IF;
  IF owned THEN SELECT lower(email) INTO e FROM auth.users WHERE id = auth.uid();
  ELSE e := nullif(lower(btrim(coalesce(p_email, ''))), '');
    IF e IS NOT NULL AND (e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}$' OR length(e) > 254) THEN RAISE EXCEPTION 'invalid_email'; END IF;
  END IF;
  c := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  INSERT INTO public.business_invites(code, inviter_email, inviter_user_id, listing_id, typed_name, typed_city)
  VALUES (c, e, CASE WHEN owned THEN auth.uid() END, lid, CASE WHEN lid IS NULL THEN nm END, CASE WHEN lid IS NULL THEN ct END);
  RETURN json_build_object('code', c, 'name', nm, 'city', ct);
END $function$;