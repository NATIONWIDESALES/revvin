CREATE TABLE public.business_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  inviter_email text,
  inviter_user_id uuid,
  listing_id uuid REFERENCES public.directory_listings(id) ON DELETE SET NULL,
  typed_name text,
  typed_city text,
  created_at timestamptz NOT NULL DEFAULT now(),
  joined_business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  joined_at timestamptz
);
CREATE INDEX business_invites_inviter_email_idx ON public.business_invites (lower(inviter_email));
CREATE INDEX business_invites_listing_idx ON public.business_invites (listing_id);
CREATE INDEX business_invites_joined_idx ON public.business_invites (joined_business_id);
GRANT ALL ON public.business_invites TO service_role;
ALTER TABLE public.business_invites ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.fn_create_business_invite(p_listing_slug text, p_name text, p_city text, p_email text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE l record; e text; c text; nm text := left(nullif(btrim(coalesce(p_name, '')), ''), 120); ct text := left(nullif(btrim(coalesce(p_city, '')), ''), 80); hdrs json; owned boolean := public.fn_email_owned();
BEGIN
  BEGIN hdrs := current_setting('request.headers', true)::json; EXCEPTION WHEN others THEN hdrs := NULL; END;
  IF hdrs IS NOT NULL AND public.fn_bot_reason(hdrs->>'user-agent', coalesce(hdrs->>'referer', 'x')) IS NOT NULL THEN RAISE EXCEPTION 'rate_limited'; END IF;
  IF NOT public.fn_rate_bucket_hit('invite_ip:' || public.fn_request_bucket(), interval '1 hour', 20) OR NOT public.fn_rate_bucket_hit('invite_global', interval '1 hour', 500) THEN RAISE EXCEPTION 'rate_limited'; END IF;
  IF nullif(btrim(coalesce(p_listing_slug, '')), '') IS NOT NULL THEN
    SELECT id, name, city INTO l FROM public.directory_listings WHERE slug = lower(btrim(p_listing_slug)) LIMIT 1;
    IF l.id IS NULL THEN RAISE EXCEPTION 'listing_not_found'; END IF;
    nm := l.name; ct := coalesce(l.city, ct);
  END IF;
  IF nm IS NULL OR length(nm) < 2 THEN RAISE EXCEPTION 'invalid_name'; END IF;
  IF owned THEN SELECT lower(email) INTO e FROM auth.users WHERE id = auth.uid();
  ELSE e := nullif(lower(btrim(coalesce(p_email, ''))), '');
    IF e IS NOT NULL AND (e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}$' OR length(e) > 254) THEN RAISE EXCEPTION 'invalid_email'; END IF;
  END IF;
  c := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  INSERT INTO public.business_invites(code, inviter_email, inviter_user_id, listing_id, typed_name, typed_city)
  VALUES (c, e, CASE WHEN owned THEN auth.uid() END, l.id, CASE WHEN l.id IS NULL THEN nm END, CASE WHEN l.id IS NULL THEN ct END);
  RETURN json_build_object('code', c, 'name', nm, 'city', ct);
END $function$;
REVOKE ALL ON FUNCTION public.fn_create_business_invite(text, text, text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.fn_create_business_invite(text, text, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_invite_mark_joined(p_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE b record; n int;
BEGIN
  IF auth.uid() IS NULL OR p_code IS NULL OR p_code !~ '^[a-f0-9]{12}$' THEN RETURN false; END IF;
  SELECT id, created_at INTO b FROM public.businesses WHERE user_id = auth.uid() ORDER BY created_at LIMIT 1;
  IF b.id IS NULL THEN RETURN false; END IF;
  UPDATE public.business_invites SET joined_business_id = b.id, joined_at = now()
   WHERE code = p_code AND joined_business_id IS NULL AND created_at <= b.created_at + interval '1 day'
     AND (inviter_user_id IS NULL OR inviter_user_id <> auth.uid());
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $function$;
REVOKE ALL ON FUNCTION public.fn_invite_mark_joined(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_invite_mark_joined(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_my_referrals()
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE e text;
BEGIN
  IF NOT public.fn_email_owned() THEN RETURN '[]'::json; END IF;
  SELECT lower(email) INTO e FROM auth.users WHERE id = auth.uid();
  IF e IS NULL THEN RETURN '[]'::json; END IF;
  RETURN coalesce((SELECT json_agg(x) FROM (
    SELECT b.name AS business_name, b.slug, b.offer_amount AS reward, r.token,
      coalesce((SELECT json_agg(json_build_object(
          'lead_first_name', split_part(btrim(l.lead_name), ' ', 1),
          'created_at', l.created_at,
          'updated_at', greatest(l.created_at, l.updated_at, w.created_at, w.marked_paid_at),
          'status', CASE l.status WHEN 'in_progress' THEN 'quoted' WHEN 'closed_won' THEN 'closed' WHEN 'closed_lost' THEN 'lost' ELSE l.status END,
          'reward_amount', w.amount,
          'reward_status', CASE WHEN w.id IS NULL THEN NULL WHEN w.status = 'paid' THEN 'paid' ELSE 'owed' END)
        ORDER BY l.created_at DESC)
        FROM public.leads l LEFT JOIN public.rewards w ON w.lead_id = l.id
        WHERE l.referrer_id = r.id), '[]'::json) AS referrals
    FROM public.referrers r JOIN public.businesses b ON b.id = r.business_id
    WHERE lower(r.email) = e AND NOT coalesce(b.is_demo, false)) x), '[]'::json);
END $function$;

CREATE OR REPLACE FUNCTION public.fn_my_joined_invites()
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE e text;
BEGIN
  IF NOT public.fn_email_owned() THEN RETURN '[]'::json; END IF;
  SELECT lower(email) INTO e FROM auth.users WHERE id = auth.uid();
  RETURN coalesce((SELECT json_agg(json_build_object('business_name', b.name, 'slug', b.slug, 'joined_at', i.joined_at,
      'has_reward', EXISTS (SELECT 1 FROM public.fn_directory_business_rows() d WHERE d.slug = b.slug AND d.has_reward)) ORDER BY i.joined_at DESC)
    FROM public.business_invites i JOIN public.businesses b ON b.id = i.joined_business_id
    WHERE (lower(i.inviter_email) = e OR i.inviter_user_id = auth.uid()) AND NOT coalesce(b.is_demo, false)), '[]'::json);
END $function$;
REVOKE ALL ON FUNCTION public.fn_my_joined_invites() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_my_joined_invites() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_my_reward_alerts(p_on boolean DEFAULT NULL)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE e text;
BEGIN
  IF NOT public.fn_email_owned() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT lower(email) INTO e FROM auth.users WHERE id = auth.uid();
  IF p_on IS NOT NULL THEN
    UPDATE public.marketplace_reward_alerts SET unsubscribed_at = CASE WHEN p_on THEN NULL ELSE coalesce(unsubscribed_at, now()) END
     WHERE lower(email) = e;
  END IF;
  RETURN (SELECT json_build_object('total', count(*), 'active', count(*) FILTER (WHERE unsubscribed_at IS NULL))
            FROM public.marketplace_reward_alerts WHERE lower(email) = e);
END $function$;
REVOKE ALL ON FUNCTION public.fn_my_reward_alerts(boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_my_reward_alerts(boolean) TO authenticated, service_role;