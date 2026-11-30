CREATE TABLE public.business_daily_views (
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  day date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('profile','referral')),
  views integer NOT NULL DEFAULT 0,
  PRIMARY KEY (business_id, day, kind)
);
GRANT ALL ON public.business_daily_views TO service_role;
ALTER TABLE public.business_daily_views ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.fn_record_business_view(p_slug text, p_kind text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE b record; hdrs json;
BEGIN
  IF p_kind NOT IN ('profile','referral') OR p_slug IS NULL OR length(p_slug) > 100 THEN RETURN false; END IF;
  BEGIN hdrs := current_setting('request.headers', true)::json; EXCEPTION WHEN others THEN hdrs := NULL; END;
  IF hdrs IS NULL OR public.fn_bot_reason(hdrs->>'user-agent', coalesce(hdrs->>'referer', 'x')) IS NOT NULL THEN RETURN false; END IF;
  SELECT id, user_id, is_demo, is_internal INTO b FROM public.businesses WHERE slug = p_slug LIMIT 1;
  IF b.id IS NULL OR coalesce(b.is_demo, false) OR coalesce(b.is_internal, false) OR b.user_id = auth.uid() THEN RETURN false; END IF;
  -- One counted view per visitor per business and kind every 6 hours; the hashed bucket is never stored with the count.
  IF NOT public.fn_rate_bucket_hit('bview:' || p_kind || ':' || b.id::text || ':' || public.fn_request_bucket(), interval '6 hours', 1) THEN RETURN false; END IF;
  IF NOT public.fn_rate_bucket_hit('bview:global', interval '1 hour', 20000) THEN RETURN false; END IF;
  INSERT INTO public.business_daily_views(business_id, day, kind, views) VALUES (b.id, (now() AT TIME ZONE 'UTC')::date, p_kind, 1)
  ON CONFLICT (business_id, day, kind) DO UPDATE SET views = public.business_daily_views.views + 1;
  RETURN true;
END $function$;
REVOKE ALL ON FUNCTION public.fn_record_business_view(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.fn_record_business_view(text, text) TO anon, authenticated, service_role;

ALTER TABLE public.quote_requests ADD COLUMN visible_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.quote_requests ADD COLUMN first_look_delayed boolean NOT NULL DEFAULT false;
ALTER TABLE public.notification_jobs ADD COLUMN quote_request_id uuid REFERENCES public.quote_requests(id) ON DELETE CASCADE;
CREATE INDEX notification_jobs_quote_request_idx ON public.notification_jobs (quote_request_id) WHERE quote_request_id IS NOT NULL;

DROP POLICY "Owners read own quote requests" ON public.quote_requests;
CREATE POLICY "Owners read own quote requests" ON public.quote_requests FOR SELECT TO authenticated
  USING (public.fn_owns_business(business_id) AND visible_at <= now());
DROP POLICY "Owners update own quote status" ON public.quote_requests;
CREATE POLICY "Owners update own quote status" ON public.quote_requests FOR UPDATE TO authenticated
  USING (public.fn_owns_business(business_id) AND visible_at <= now())
  WITH CHECK (public.fn_owns_business(business_id));

-- Every delivery through this function is a marketplace broadcast; direct profile requests insert quote_requests elsewhere and are never delayed.
CREATE OR REPLACE FUNCTION public.fn_quote_deliver_one(p_broadcast uuid, p_business uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE q public.marketplace_quote_broadcasts%ROWTYPE; b record; qid uuid; msg text; lines text[]; delay boolean;
BEGIN
  SELECT * INTO q FROM public.marketplace_quote_broadcasts WHERE id = p_broadcast;
  IF q.id IS NULL THEN RETURN false; END IF;
  SELECT business_email, plan, pro_trial_ends_at INTO b FROM public.businesses WHERE id = p_business;
  -- Same rule as fn_effective_plan: paid Pro or an active trial sees broadcasts first.
  delay := NOT public.fn_plan_is_pro(b.plan, b.pro_trial_ends_at);
  msg := left('Trade: ' || q.trade || E'\nLocation: ' || q.city || coalesce(E'\nTiming: ' || q.timing, '') || E'\n\n' || q.details, 1500);
  INSERT INTO public.quote_requests(business_id, name, email, phone, message, broadcast_id, visible_at, first_look_delayed)
  VALUES (p_business, q.name, q.email, q.phone, msg, q.id, CASE WHEN delay THEN now() + interval '2 hours' ELSE now() END, delay)
  ON CONFLICT (broadcast_id, business_id) WHERE broadcast_id IS NOT NULL DO NOTHING
  RETURNING id INTO qid;
  IF qid IS NULL THEN RETURN false; END IF;
  IF delay THEN
    -- Durable delayed delivery: the notification worker retries until sent.
    INSERT INTO public.notification_jobs(business_id, event, quote_request_id, next_attempt_at)
    VALUES (p_business, 'quote_first_look', qid, now() + interval '2 hours');
    RETURN true;
  END IF;
  IF nullif(btrim(coalesce(b.business_email, '')), '') IS NOT NULL THEN
    lines := ARRAY['Name: ' || q.name, 'Email: ' || q.email] || CASE WHEN q.phone IS NOT NULL THEN ARRAY['Phone: ' || q.phone] ELSE ARRAY[]::text[] END || ARRAY['Message: ' || msg];
    PERFORM public.enqueue_email('transactional_emails', jsonb_build_object(
      'to', b.business_email, 'from', 'Revvin <info@revvin.co>', 'reply_to', q.email,
      'subject', left('New quote request from ' || q.name, 200),
      'text', 'You have a new quote request from your Revvin profile.' || E'\n\n' || array_to_string(lines, E'\n')
              || E'\n\nSent through the Revvin marketplace. Up to 2 other local businesses may also have received this request.'
              || E'\n\nReply to this email to answer ' || q.name || ' directly.',
      'html', '<p>You have a new quote request from your Revvin profile.</p>'
              || (SELECT string_agg('<p style="white-space:pre-wrap">' || public.fn_directory_html(l) || '</p>', '') FROM unnest(lines) l)
              || '<p>Sent through the Revvin marketplace. Up to 2 other local businesses may also have received this request.</p>'
              || '<p>Reply to this email to answer ' || public.fn_directory_html(q.name) || ' directly.</p>',
      'purpose', 'transactional', 'label', 'quote_request',
      'queued_at', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'idempotency_key', 'quote_request:' || qid::text, 'message_id', gen_random_uuid()::text));
  END IF;
  RETURN true;
END $function$;

CREATE OR REPLACE FUNCTION public.fn_business_week_stats(p_business_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE since timestamptz := now() - interval '7 days'; owner uuid;
BEGIN
  SELECT user_id INTO owner FROM public.businesses WHERE id = p_business_id;
  IF owner IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  IF coalesce(auth.role(), '') <> 'service_role' AND session_user NOT IN ('postgres', 'supabase_admin') AND auth.uid() IS DISTINCT FROM owner THEN RAISE EXCEPTION 'not_authorized'; END IF;
  RETURN jsonb_build_object(
    'profile_views', (SELECT coalesce(sum(views), 0) FROM public.business_daily_views WHERE business_id = p_business_id AND kind = 'profile' AND day > (since AT TIME ZONE 'UTC')::date),
    'referral_views', (SELECT coalesce(sum(views), 0) FROM public.business_daily_views WHERE business_id = p_business_id AND kind = 'referral' AND day > (since AT TIME ZONE 'UTC')::date),
    'quote_requests', (SELECT count(*) FROM public.quote_requests WHERE business_id = p_business_id AND visible_at > since AND visible_at <= now()),
    'referrals', (SELECT count(*) FROM public.leads WHERE business_id = p_business_id AND created_at > since),
    'new_reviews', (SELECT count(*) FROM public.business_reviews WHERE business_id = p_business_id AND status = 'published' AND submitted_at > since));
END $function$;
REVOKE ALL ON FUNCTION public.fn_business_week_stats(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_business_week_stats(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_review_share_link()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE b public.businesses%ROWTYPE; tok text; used int;
BEGIN
  SELECT * INTO b FROM public.businesses WHERE user_id = auth.uid() LIMIT 1;
  IF b.id IS NULL OR coalesce(b.is_disabled, false) THEN RAISE EXCEPTION 'business_not_found'; END IF;
  IF coalesce(b.is_demo, false) THEN RAISE EXCEPTION 'demo_account'; END IF;
  IF NOT public.fn_rate_bucket_hit('review_share:' || b.id::text, interval '1 hour', 30) THEN RAISE EXCEPTION 'rate_limited'; END IF;
  IF NOT public.fn_plan_is_pro(b.plan, b.pro_trial_ends_at) THEN
    SELECT count(*) INTO used FROM public.business_reviews WHERE business_id = b.id AND created_at >= date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
    IF used >= 50 THEN RAISE EXCEPTION 'monthly_limit'; END IF;
  END IF;
  tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  INSERT INTO public.business_reviews(business_id, token, status) VALUES (b.id, tok, 'requested');
  RETURN tok;
END $function$;
REVOKE ALL ON FUNCTION public.fn_review_share_link() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_review_share_link() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_upgrade_signals()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE b public.businesses%ROWTYPE;
BEGIN
  SELECT * INTO b FROM public.businesses WHERE user_id = auth.uid() LIMIT 1;
  IF b.id IS NULL THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'pro', public.fn_plan_is_pro(b.plan, b.pro_trial_ends_at),
    'delayed_quotes', (SELECT count(*) FROM public.quote_requests WHERE business_id = b.id AND first_look_delayed AND visible_at <= now()),
    'published_reviews', (SELECT count(*) FROM public.business_reviews WHERE business_id = b.id AND status = 'published'),
    'photos', (SELECT count(*) FROM public.business_photos WHERE business_id = b.id),
    'contacts', (SELECT count(*) FROM public.referral_contacts WHERE business_id = b.id),
    'launch_used', EXISTS (SELECT 1 FROM public.referral_launch_claims WHERE business_id = b.id));
END $function$;
REVOKE ALL ON FUNCTION public.fn_upgrade_signals() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_upgrade_signals() TO authenticated, service_role;