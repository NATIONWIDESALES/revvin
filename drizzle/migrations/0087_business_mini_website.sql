ALTER TABLE public.businesses
  ADD COLUMN site_style text CHECK (site_style IN ('classic','bold')),
  ADD COLUMN site_header text CHECK (site_header IN ('light','dark')),
  ADD COLUMN site_opened_at timestamptz;

ALTER TABLE public.business_daily_views DROP CONSTRAINT business_daily_views_kind_check;
ALTER TABLE public.business_daily_views ADD CONSTRAINT business_daily_views_kind_check CHECK (kind IN ('profile','referral','site'));

CREATE OR REPLACE FUNCTION public.fn_record_business_view(p_slug text, p_kind text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE b record; hdrs json;
BEGIN
  IF p_kind NOT IN ('profile','referral','site') OR p_slug IS NULL OR length(p_slug) > 100 THEN RETURN false; END IF;
  BEGIN hdrs := current_setting('request.headers', true)::json; EXCEPTION WHEN others THEN hdrs := NULL; END;
  IF hdrs IS NULL OR public.fn_bot_reason(hdrs->>'user-agent', coalesce(hdrs->>'referer', 'x')) IS NOT NULL THEN RETURN false; END IF;
  SELECT id, user_id, is_demo, is_internal INTO b FROM public.businesses WHERE slug = p_slug LIMIT 1;
  IF b.id IS NULL OR coalesce(b.is_demo, false) OR coalesce(b.is_internal, false) OR b.user_id = auth.uid() THEN RETURN false; END IF;
  IF NOT public.fn_rate_bucket_hit('bview:' || p_kind || ':' || b.id::text || ':' || public.fn_request_bucket(), interval '6 hours', 1) THEN RETURN false; END IF;
  IF NOT public.fn_rate_bucket_hit('bview:global', interval '1 hour', 20000) THEN RETURN false; END IF;
  INSERT INTO public.business_daily_views(business_id, day, kind, views) VALUES (b.id, (now() AT TIME ZONE 'UTC')::date, p_kind, 1)
  ON CONFLICT (business_id, day, kind) DO UPDATE SET views = public.business_daily_views.views + 1;
  RETURN true;
END $function$;

CREATE OR REPLACE FUNCTION public.fn_business_week_stats(p_business_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE since timestamptz := now() - interval '7 days'; owner uuid;
BEGIN
  SELECT user_id INTO owner FROM public.businesses WHERE id = p_business_id;
  IF owner IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  IF coalesce(auth.role(), '') <> 'service_role' AND session_user NOT IN ('postgres', 'supabase_admin') AND auth.uid() IS DISTINCT FROM owner THEN RAISE EXCEPTION 'not_authorized'; END IF;
  RETURN jsonb_build_object(
    'profile_views', (SELECT coalesce(sum(views), 0) FROM public.business_daily_views WHERE business_id = p_business_id AND kind = 'profile' AND day > (since AT TIME ZONE 'UTC')::date),
    'referral_views', (SELECT coalesce(sum(views), 0) FROM public.business_daily_views WHERE business_id = p_business_id AND kind = 'referral' AND day > (since AT TIME ZONE 'UTC')::date),
    'site_views', (SELECT coalesce(sum(views), 0) FROM public.business_daily_views WHERE business_id = p_business_id AND kind = 'site' AND day > (since AT TIME ZONE 'UTC')::date),
    'quote_requests', (SELECT count(*) FROM public.quote_requests WHERE business_id = p_business_id AND visible_at > since AND visible_at <= now()),
    'referrals', (SELECT count(*) FROM public.leads WHERE business_id = p_business_id AND created_at > since),
    'new_reviews', (SELECT count(*) FROM public.business_reviews WHERE business_id = p_business_id AND status = 'published' AND submitted_at > since));
END $function$;

-- Public website eligibility: a live, verified-owner (claimed) business that is not a demo or internal page.
CREATE OR REPLACE FUNCTION public.fn_site_eligible(b public.businesses) RETURNS boolean LANGUAGE sql STABLE SET search_path TO 'public','pg_catalog' AS $$
  SELECT b.user_id IS NOT NULL AND b.ownership_status = 'verified' AND public.fn_page_live(b.account_status, b.is_published, b.is_disabled)
    AND NOT coalesce(b.is_internal,false) AND NOT coalesce(b.is_demo,false)
$$;

CREATE OR REPLACE FUNCTION public.fn_site(p_slug text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
DECLARE b public.businesses%ROWTYPE; base jsonb; owner boolean; pro boolean;
BEGIN
  IF p_slug IS NULL OR length(p_slug) > 100 THEN RETURN NULL; END IF;
  SELECT * INTO b FROM public.businesses WHERE slug = lower(p_slug) LIMIT 1;
  IF b.id IS NULL THEN RETURN NULL; END IF;
  owner := b.user_id = auth.uid();
  IF NOT owner AND NOT public.fn_site_eligible(b) THEN RETURN NULL; END IF;
  base := public.fn_business_profile(p_slug);
  IF base IS NULL THEN RETURN NULL; END IF;
  pro := public.fn_plan_is_pro(b.plan, b.pro_trial_ends_at);
  RETURN base || jsonb_build_object(
    'services', b.services, 'founded_year', b.founded_year, 'license_number', b.license_number, 'social_links', b.social_links,
    'cover_image_url', b.cover_image_url, 'brand_color', b.brand_color, 'headline', b.headline, 'welcome_message', b.welcome_message,
    'site_style', coalesce(b.site_style,'classic'), 'site_header', coalesce(b.site_header,'light'),
    'show_revvin_footer', NOT pro, 'can_quote', pro AND b.ownership_status = 'verified',
    'site_live', public.fn_site_eligible(b), 'is_owner_preview', owner AND NOT public.fn_site_eligible(b));
END $$;
REVOKE ALL ON FUNCTION public.fn_site(text) FROM public;
GRANT EXECUTE ON FUNCTION public.fn_site(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fn_site_eligible(public.businesses) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_site_eligible(public.businesses) TO service_role;

-- Sitemap: eligible sites with real content (a description or services) plus a phone. Regulated trades included; they simply show no reward.
CREATE OR REPLACE FUNCTION public.fn_site_sitemap() RETURNS TABLE(slug text, updated_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
  SELECT b.slug, b.updated_at FROM public.businesses b
  WHERE public.fn_site_eligible(b) AND b.slug IS NOT NULL
    AND nullif(btrim(coalesce(b.phone,'')),'') IS NOT NULL
    AND (nullif(btrim(coalesce(b.description,'')),'') IS NOT NULL OR coalesce(array_length(b.services,1),0) > 0)
  ORDER BY b.slug LIMIT 5000
$$;
REVOKE ALL ON FUNCTION public.fn_site_sitemap() FROM public;
GRANT EXECUTE ON FUNCTION public.fn_site_sitemap() TO anon, authenticated, service_role;

-- Owner settings: style, header shade, first open or share.
CREATE OR REPLACE FUNCTION public.fn_site_settings(p_style text, p_header text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF (p_style IS NOT NULL AND p_style NOT IN ('classic','bold')) OR (p_header IS NOT NULL AND p_header NOT IN ('light','dark')) THEN RAISE EXCEPTION 'invalid_style'; END IF;
  UPDATE public.businesses SET site_style = coalesce(p_style, site_style), site_header = coalesce(p_header, site_header)
  WHERE id = (SELECT id FROM public.businesses WHERE user_id = auth.uid() ORDER BY created_at LIMIT 1);
  RETURN FOUND;
END $$;
CREATE OR REPLACE FUNCTION public.fn_site_mark_opened() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  UPDATE public.businesses SET site_opened_at = now()
  WHERE id = (SELECT id FROM public.businesses WHERE user_id = auth.uid() ORDER BY created_at LIMIT 1) AND site_opened_at IS NULL;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.fn_site_settings(text,text) FROM public, anon;
REVOKE ALL ON FUNCTION public.fn_site_mark_opened() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_site_settings(text,text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fn_site_mark_opened() TO authenticated, service_role;

CREATE TABLE public.domain_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  domain text NOT NULL,
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','in_progress','live','declined')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX domain_requests_business_idx ON public.domain_requests (business_id, created_at DESC);
GRANT SELECT ON public.domain_requests TO authenticated;
GRANT ALL ON public.domain_requests TO service_role;
ALTER TABLE public.domain_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their domain requests" ON public.domain_requests FOR SELECT TO authenticated
USING (business_id IN (SELECT id FROM public.businesses WHERE user_id = (select auth.uid())));

CREATE OR REPLACE FUNCTION public.fn_domain_request(p_domain text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
DECLARE b public.businesses%ROWTYPE; d text; rid uuid; owner_email text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT * INTO b FROM public.businesses WHERE user_id = auth.uid() ORDER BY created_at LIMIT 1;
  IF b.id IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF NOT public.fn_plan_is_pro(b.plan, b.pro_trial_ends_at) THEN RAISE EXCEPTION 'pro_required'; END IF;
  d := lower(btrim(coalesce(p_domain,'')));
  d := regexp_replace(regexp_replace(d, '^https?://', ''), '^www\.', '');
  d := regexp_replace(d, '/.*$', '');
  IF length(d) > 253 OR d !~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$' THEN RAISE EXCEPTION 'invalid_domain'; END IF;
  IF NOT public.fn_rate_bucket_hit('domain:' || b.id::text, interval '1 day', 3) THEN RAISE EXCEPTION 'rate_limited'; END IF;
  INSERT INTO public.domain_requests(business_id, domain) VALUES (b.id, d) RETURNING id INTO rid;
  SELECT email INTO owner_email FROM auth.users WHERE id = auth.uid();
  PERFORM public.enqueue_email('transactional_emails', jsonb_build_object(
    'to','info@revvin.co','from','Revvin <info@revvin.co>','reply_to',coalesce(owner_email,'info@revvin.co'),
    'sender_domain','notify.revvin.co','subject','[Domain] Request from '||left(regexp_replace(b.name,'[\r\n]',' ','g'),120),
    'text','New own-domain request'||E'\nBusiness: '||regexp_replace(b.name,'[\r\n]',' ','g')||E'\nWebsite: https://revvin.co/site/'||coalesce(b.slug,'')||E'\nOwner email: '||coalesce(owner_email,'unknown')||E'\nDomain: '||d||E'\nEmail the owner setup steps. The domain is bought from a registrar and is not included.'||E'\nDomain list: https://revvin.co/__sa?tab=domains',
    'purpose','transactional','label','domain_request_admin','unsubscribe_token',public.fn_email_unsubscribe_token('info@revvin.co'),
    'queued_at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'idempotency_key','domain_admin:'||rid::text,'message_id',gen_random_uuid()::text));
  RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.fn_domain_request(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_domain_request(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_admin_domain_requests() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RAISE EXCEPTION 'not_authorized'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(r) || jsonb_build_object('business_name', b.name, 'business_slug', b.slug,
    'owner_email', (SELECT email FROM auth.users u WHERE u.id = b.user_id)) ORDER BY r.created_at DESC)
    FROM public.domain_requests r JOIN public.businesses b ON b.id = r.business_id), '[]'::jsonb);
END $$;
CREATE OR REPLACE FUNCTION public.fn_admin_domain_update(p_id uuid, p_status text, p_notes text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF p_status NOT IN ('requested','in_progress','live','declined') OR length(coalesce(p_notes,'')) > 2000 THEN RAISE EXCEPTION 'invalid_status'; END IF;
  UPDATE public.domain_requests SET status = p_status, notes = nullif(btrim(coalesce(p_notes,'')),''), updated_at = now() WHERE id = p_id;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.fn_admin_domain_requests() FROM public, anon;
REVOKE ALL ON FUNCTION public.fn_admin_domain_update(uuid,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_admin_domain_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_admin_domain_update(uuid,text,text) TO authenticated;

DO $$ DECLARE d text; BEGIN
  d := pg_get_functiondef('public.fn_submit_public_capture(text,jsonb)'::regprocedure);
  d := replace(d, '''team_leaderboard_viewed'']', '''team_leaderboard_viewed'',''site_viewed'',''site_call_clicked'',''site_quote_started'',''site_share_clicked'',''site_style_changed'',''domain_request_submitted'']');
  IF position('domain_request_submitted' in d)=0 THEN RAISE EXCEPTION 'event list not updated'; END IF;
  EXECUTE d;
END $$;