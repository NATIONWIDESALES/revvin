ALTER TABLE public.referrers ADD COLUMN is_team boolean NOT NULL DEFAULT false, ADD COLUMN team_role text, ADD COLUMN member_token text UNIQUE, ADD COLUMN team_added_at timestamptz;
ALTER TABLE public.businesses ADD COLUMN team_reward_amount numeric;
ALTER TABLE public.rewards ADD COLUMN is_team boolean NOT NULL DEFAULT false;
CREATE INDEX referrers_team_idx ON public.referrers (business_id) WHERE is_team;

CREATE TABLE public.boost_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  service_area text NOT NULL,
  trade text NOT NULL,
  start_date date NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','running','completed','declined')),
  impressions integer, clicks integer, spend numeric, profile_views integer, quote_requests integer, referrals integer,
  started_at timestamptz, ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX boost_requests_business_idx ON public.boost_requests (business_id, created_at DESC);
GRANT SELECT ON public.boost_requests TO authenticated;
GRANT ALL ON public.boost_requests TO service_role;
ALTER TABLE public.boost_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their boost requests" ON public.boost_requests FOR SELECT TO authenticated
USING (business_id IN (SELECT id FROM public.businesses WHERE user_id = (select auth.uid())));

CREATE OR REPLACE FUNCTION public.fn_boost_ready(p_business_id uuid) RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_catalog AS $$
  SELECT array_remove(ARRAY[
    CASE WHEN NOT coalesce(b.is_published,false) THEN 'published' END,
    CASE WHEN nullif(btrim(coalesce(b.logo_url,'')),'') IS NULL THEN 'logo' END,
    CASE WHEN nullif(btrim(coalesce(b.offer_amount,'')),'') IS NULL AND nullif(btrim(coalesce(b.description,'')),'') IS NULL THEN 'reward_or_description' END
  ], NULL) FROM public.businesses b WHERE b.id=p_business_id
$$;
REVOKE ALL ON FUNCTION public.fn_boost_ready(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_boost_ready(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.fn_boost_request(p_service_area text, p_trade text, p_start_date date, p_note text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE b public.businesses%ROWTYPE; missing text[]; rid uuid; owner_email text; body text; tok text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT * INTO b FROM public.businesses WHERE user_id=auth.uid() ORDER BY created_at LIMIT 1;
  IF b.id IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  missing := public.fn_boost_ready(b.id);
  IF cardinality(missing)>0 THEN RAISE EXCEPTION 'not_ready:%', array_to_string(missing,','); END IF;
  IF length(btrim(coalesce(p_service_area,''))) NOT BETWEEN 2 AND 200 OR length(btrim(coalesce(p_trade,''))) NOT BETWEEN 2 AND 80
     OR length(coalesce(p_note,''))>1000 OR p_start_date IS NULL OR p_start_date < (now() AT TIME ZONE 'America/Chicago')::date OR p_start_date > current_date+120 THEN RAISE EXCEPTION 'invalid_request'; END IF;
  IF NOT public.fn_rate_bucket_hit('boost:'||b.id::text, interval '1 day', 3) THEN RAISE EXCEPTION 'rate_limited'; END IF;
  INSERT INTO public.boost_requests(business_id,service_area,trade,start_date,note)
  VALUES (b.id, btrim(p_service_area), btrim(p_trade), p_start_date, nullif(btrim(coalesce(p_note,'')),'')) RETURNING id INTO rid;
  SELECT email INTO owner_email FROM auth.users WHERE id=auth.uid();
  body := 'New Boost request'||E'\nBusiness: '||regexp_replace(b.name,'[\r\n]',' ','g')||E'\nProfile: https://revvin.co/b/'||coalesce(b.slug,'')||E'\nOwner email: '||coalesce(owner_email,'unknown')||E'\nService area: '||regexp_replace(btrim(p_service_area),'[\r\n]',' ','g')||E'\nTrade: '||regexp_replace(btrim(p_trade),'[\r\n]',' ','g')||E'\nStart date: '||p_start_date::text||E'\nNote: '||coalesce(regexp_replace(nullif(btrim(coalesce(p_note,'')),''),'[\r\n]+',' ','g'),'none')||E'\nPrice quoted: $100 for 7 days. Confirm timing and payment by email.'||E'\nBoost list: https://revvin.co/__sa?tab=boosts';
  PERFORM public.enqueue_email('transactional_emails',jsonb_build_object(
    'to','info@revvin.co','from','Revvin <info@revvin.co>','reply_to',coalesce(owner_email,'info@revvin.co'),
    'sender_domain','notify.revvin.co','subject','[Boost] Request from '||left(regexp_replace(b.name,'[\r\n]',' ','g'),120),'text',body,
    'purpose','transactional','label','boost_request_admin','unsubscribe_token',public.fn_email_unsubscribe_token('info@revvin.co'),
    'queued_at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'idempotency_key','boost_admin:'||rid::text,'message_id',gen_random_uuid()::text));
  IF owner_email IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.suppressed_emails s WHERE lower(s.email)=lower(owner_email)) THEN
    tok := public.fn_email_unsubscribe_token(owner_email);
    PERFORM public.enqueue_email('transactional_emails',jsonb_build_object(
      'to',owner_email,'from','Revvin <info@revvin.co>','reply_to','info@revvin.co',
      'sender_domain','notify.revvin.co','subject','We got your Boost request',
      'text','Thanks for requesting a Boost for '||regexp_replace(b.name,'[\r\n]',' ','g')||'.'||E'\n\n'||'Requested start: '||p_start_date::text||E'\n'||'Service area: '||regexp_replace(btrim(p_service_area),'[\r\n]',' ','g')||E'\n\n'||'The Revvin team will email you to confirm timing and payment. No payment is taken in the app. Boost is $100 for 7 days. Most of the fee goes to ad spend. Revvin does not guarantee jobs.'||E'\n\n'||'Questions? Reply to this email.',
      'purpose','transactional','label','boost_request_owner','unsubscribe_token',tok,
      'queued_at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'idempotency_key','boost_owner:'||rid::text,'message_id',gen_random_uuid()::text));
  END IF;
  RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.fn_boost_request(text,text,date,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_boost_request(text,text,date,text) TO authenticated, service_role;

-- Real activity in a boost window, from stored rows.
CREATE OR REPLACE FUNCTION public.fn_boost_window_stats(p_business_id uuid, p_from timestamptz, p_to timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_catalog AS $$
  SELECT jsonb_build_object(
    'profile_views', (SELECT coalesce(sum(views),0) FROM public.business_daily_views WHERE business_id=p_business_id AND day BETWEEN p_from::date AND p_to::date),
    'quote_requests', (SELECT count(*) FROM public.quote_requests WHERE business_id=p_business_id AND created_at>=p_from AND created_at<p_to),
    'referrals', (SELECT count(*) FROM public.leads WHERE business_id=p_business_id AND created_at>=p_from AND created_at<p_to))
$$;
REVOKE ALL ON FUNCTION public.fn_boost_window_stats(uuid,timestamptz,timestamptz) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_boost_window_stats(uuid,timestamptz,timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.fn_my_boosts() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE bid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RETURN '{"boosts":[],"missing":[]}'::jsonb; END IF;
  SELECT id INTO bid FROM public.businesses WHERE user_id=auth.uid() ORDER BY created_at LIMIT 1;
  IF bid IS NULL THEN RETURN '{"boosts":[],"missing":[]}'::jsonb; END IF;
  RETURN jsonb_build_object('missing', to_jsonb(public.fn_boost_ready(bid)), 'boosts', coalesce((SELECT jsonb_agg(jsonb_build_object(
    'id',r.id,'status',r.status,'start_date',r.start_date,'service_area',r.service_area,'trade',r.trade,'created_at',r.created_at,
    'impressions',r.impressions,'clicks',r.clicks,'spend',r.spend,'started_at',r.started_at,'ended_at',r.ended_at,
    'window', CASE WHEN r.status='completed' AND r.started_at IS NOT NULL AND r.ended_at IS NOT NULL THEN public.fn_boost_window_stats(bid,r.started_at,r.ended_at) END
  ) ORDER BY r.created_at DESC) FROM public.boost_requests r WHERE r.business_id=bid),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.fn_my_boosts() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_my_boosts() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_admin_boosts() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_catalog AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RAISE EXCEPTION 'not_authorized'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(r) || jsonb_build_object('business_name',b.name,'business_slug',b.slug,
     'owner_email',(SELECT email FROM auth.users u WHERE u.id=b.user_id),
     'window', CASE WHEN r.started_at IS NOT NULL AND r.ended_at IS NOT NULL THEN public.fn_boost_window_stats(b.id,r.started_at,r.ended_at) END)
     ORDER BY r.created_at DESC) FROM public.boost_requests r JOIN public.businesses b ON b.id=r.business_id),'[]'::jsonb);
END $$;
CREATE OR REPLACE FUNCTION public.fn_admin_boost_update(p_id uuid, p_status text, p_results jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE n jsonb := coalesce(p_results,'{}'::jsonb);
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF p_status NOT IN ('requested','approved','running','completed','declined') THEN RAISE EXCEPTION 'invalid_status'; END IF;
  UPDATE public.boost_requests SET status=p_status,
    impressions=CASE WHEN n ? 'impressions' THEN nullif(n->>'impressions','')::integer ELSE impressions END,
    clicks=CASE WHEN n ? 'clicks' THEN nullif(n->>'clicks','')::integer ELSE clicks END,
    spend=CASE WHEN n ? 'spend' THEN nullif(n->>'spend','')::numeric ELSE spend END,
    profile_views=CASE WHEN n ? 'profile_views' THEN nullif(n->>'profile_views','')::integer ELSE profile_views END,
    quote_requests=CASE WHEN n ? 'quote_requests' THEN nullif(n->>'quote_requests','')::integer ELSE quote_requests END,
    referrals=CASE WHEN n ? 'referrals' THEN nullif(n->>'referrals','')::integer ELSE referrals END,
    started_at=CASE WHEN n ? 'started_at' THEN nullif(n->>'started_at','')::timestamptz ELSE started_at END,
    ended_at=CASE WHEN n ? 'ended_at' THEN nullif(n->>'ended_at','')::timestamptz ELSE ended_at END,
    updated_at=now() WHERE id=p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF p_status='completed' AND EXISTS (SELECT 1 FROM public.boost_requests WHERE id=p_id AND (started_at IS NULL OR ended_at IS NULL OR ended_at<=started_at)) THEN RAISE EXCEPTION 'dates_required'; END IF;
  IF EXISTS (SELECT 1 FROM public.boost_requests WHERE id=p_id AND (impressions<0 OR clicks<0 OR spend<0)) THEN RAISE EXCEPTION 'invalid_results'; END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.fn_admin_boosts() FROM public, anon;
REVOKE ALL ON FUNCTION public.fn_admin_boost_update(uuid,text,jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_admin_boosts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_admin_boost_update(uuid,text,jsonb) TO authenticated;

-- Team members
CREATE OR REPLACE FUNCTION public.fn_team_add_member(p_name text, p_email text, p_phone text, p_role text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE b public.businesses%ROWTYPE; n int; r public.referrers%ROWTYPE; e text := nullif(lower(btrim(coalesce(p_email,''))),''); ph text := nullif(btrim(coalesce(p_phone,'')),'');
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT * INTO b FROM public.businesses WHERE user_id=auth.uid() ORDER BY created_at LIMIT 1;
  IF b.id IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF length(btrim(coalesce(p_name,''))) NOT BETWEEN 1 AND 80 OR length(coalesce(p_role,''))>40
     OR (e IS NOT NULL AND (length(e)>254 OR e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'))
     OR (ph IS NOT NULL AND ph !~ '^[0-9+() .-]{7,24}$') THEN RAISE EXCEPTION 'invalid_member'; END IF;
  SELECT count(*) INTO n FROM public.referrers WHERE business_id=b.id AND is_team;
  IF n>=1 AND public.fn_effective_plan(b.id)<>'pro' THEN RAISE EXCEPTION 'team_limit'; END IF;
  IF n>=100 THEN RAISE EXCEPTION 'team_limit'; END IF;
  INSERT INTO public.referrers(business_id,name,email,phone,token,is_team,team_role,member_token,team_added_at)
  VALUES (b.id, btrim(p_name), e, ph, replace(gen_random_uuid()::text,'-',''), true, nullif(btrim(coalesce(p_role,'')),''), replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''), now())
  RETURNING * INTO r;
  RETURN jsonb_build_object('id',r.id,'token',r.token,'member_token',r.member_token);
END $$;
CREATE OR REPLACE FUNCTION public.fn_team_remove_member(p_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
BEGIN
  -- Keeps the referrer row and its credited referrals; it only leaves the team list.
  UPDATE public.referrers r SET is_team=false, member_token=NULL FROM public.businesses b
   WHERE r.id=p_id AND b.id=r.business_id AND b.user_id=auth.uid() AND r.is_team;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_authorized'; END IF; RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.fn_team_set_reward(p_amount numeric) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
BEGIN
  IF p_amount IS NOT NULL AND (p_amount<=1 OR p_amount>100000) THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  UPDATE public.businesses SET team_reward_amount=p_amount WHERE id=(SELECT id FROM public.businesses WHERE user_id=auth.uid() ORDER BY created_at LIMIT 1);
  IF NOT FOUND THEN RAISE EXCEPTION 'not_authorized'; END IF; RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.fn_team_board() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE bid uuid; m timestamptz := date_trunc('month', now() AT TIME ZONE 'America/Chicago') AT TIME ZONE 'America/Chicago';
BEGIN
  SELECT id INTO bid FROM public.businesses WHERE user_id=auth.uid() ORDER BY created_at LIMIT 1;
  IF auth.uid() IS NULL OR bid IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  RETURN jsonb_build_object('plan', public.fn_effective_plan(bid), 'team_reward_amount', (SELECT team_reward_amount FROM public.businesses WHERE id=bid),
   'members', coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'email',r.email,'phone',r.phone,'role',r.team_role,'token',r.token,'member_token',r.member_token,'added_at',r.team_added_at,
     'sent_month',(SELECT count(*) FROM public.leads l WHERE l.referrer_id=r.id AND l.created_at>=m),
     'sent_all',(SELECT count(*) FROM public.leads l WHERE l.referrer_id=r.id),
     'closed_month',(SELECT count(*) FROM public.leads l WHERE l.referrer_id=r.id AND l.status='closed_won' AND coalesce(l.closed_at,l.updated_at)>=m),
     'closed_all',(SELECT count(*) FROM public.leads l WHERE l.referrer_id=r.id AND l.status='closed_won'),
     'rewards_month',(SELECT coalesce(sum(w.amount),0) FROM public.rewards w JOIN public.leads l ON l.id=w.lead_id WHERE l.referrer_id=r.id AND w.created_at>=m),
     'rewards_all',(SELECT coalesce(sum(w.amount),0) FROM public.rewards w JOIN public.leads l ON l.id=w.lead_id WHERE l.referrer_id=r.id)
   ) ORDER BY r.team_added_at) FROM public.referrers r WHERE r.business_id=bid AND r.is_team),'[]'::jsonb));
END $$;
-- Member page: opened from the private member link, no account.
CREATE OR REPLACE FUNCTION public.fn_team_member_page(p_member_token text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE r public.referrers%ROWTYPE; b public.businesses%ROWTYPE;
BEGIN
  IF coalesce(p_member_token,'') !~ '^[a-f0-9]{64}$' THEN RETURN NULL; END IF;
  SELECT * INTO r FROM public.referrers WHERE member_token=p_member_token AND is_team LIMIT 1;
  IF r.id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO b FROM public.businesses WHERE id=r.business_id;
  RETURN jsonb_build_object('first_name',split_part(btrim(r.name),' ',1),'role',r.team_role,'token',r.token,'business_name',b.name,'slug',b.slug,'logo_url',b.logo_url,
    'sent',(SELECT count(*) FROM public.leads WHERE referrer_id=r.id),
    'closed',(SELECT count(*) FROM public.leads WHERE referrer_id=r.id AND status='closed_won'));
END $$;
REVOKE ALL ON FUNCTION public.fn_team_add_member(text,text,text,text) FROM public, anon;
REVOKE ALL ON FUNCTION public.fn_team_remove_member(uuid) FROM public, anon;
REVOKE ALL ON FUNCTION public.fn_team_set_reward(numeric) FROM public, anon;
REVOKE ALL ON FUNCTION public.fn_team_board() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_team_add_member(text,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_team_remove_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_team_set_reward(numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_team_board() TO authenticated;
REVOKE ALL ON FUNCTION public.fn_team_member_page(text) FROM public;
GRANT EXECUTE ON FUNCTION public.fn_team_member_page(text) TO anon, authenticated;

-- Team reward on closed jobs
CREATE OR REPLACE FUNCTION public.fn_autocreate_reward_on_won()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE _amount numeric := 0; _raw text; _team boolean := false; _team_amount numeric;
BEGIN
  IF NEW.status = 'closed_won' AND (OLD.status IS DISTINCT FROM NEW.status) THEN
    IF EXISTS (SELECT 1 FROM public.rewards WHERE lead_id = NEW.id) THEN RETURN NEW; END IF;
    SELECT offer_amount, team_reward_amount INTO _raw, _team_amount FROM public.businesses WHERE id = NEW.business_id;
    IF NEW.referrer_id IS NOT NULL THEN SELECT coalesce(is_team,false) INTO _team FROM public.referrers WHERE id = NEW.referrer_id; END IF;
    IF coalesce(_team,false) AND _team_amount IS NOT NULL THEN
      _amount := _team_amount;
    ELSIF _raw IS NOT NULL THEN
      BEGIN _amount := (regexp_replace(_raw, '[^0-9.]', '', 'g'))::numeric; EXCEPTION WHEN OTHERS THEN _amount := 0; END;
    END IF;
    INSERT INTO public.rewards (business_id, lead_id, referrer_name, referrer_contact, amount, is_team)
    VALUES (NEW.business_id, NEW.id, NEW.referrer_name, COALESCE(NEW.referrer_email, NEW.referrer_phone), COALESCE(_amount, 0), coalesce(_team,false));
  END IF;
  RETURN NEW;
END;
$function$;

DO $$ DECLARE d text; BEGIN
  d := pg_get_functiondef('public.fn_submit_public_capture(text,jsonb)'::regprocedure);
  d := replace(d, '''me_viewed'']', '''me_viewed'',''boost_page_viewed'',''boost_request_started'',''boost_request_submitted'',''team_member_added'',''team_link_shared'',''team_leaderboard_viewed'']');
  IF position('team_leaderboard_viewed' in d)=0 THEN RAISE EXCEPTION 'event list not updated'; END IF;
  EXECUTE d;
END $$;