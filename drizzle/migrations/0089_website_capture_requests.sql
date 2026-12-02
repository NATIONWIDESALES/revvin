CREATE OR REPLACE FUNCTION public.fn_normalize_business_website(p_input text) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path=public,pg_catalog AS $$
DECLARE v text := btrim(coalesce(p_input,'')); host text; tail text; scheme text;
BEGIN
 IF v='' OR length(v)>300 OR v ~ '[[:space:]]' THEN RETURN NULL; END IF;
 IF v !~* '^https?://' THEN v := 'https://'||v; END IF;
 IF v !~* '^https?://([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}([/?#].*)?$' THEN RETURN NULL; END IF;
 scheme := lower(split_part(v,'://',1)); host := lower(split_part(regexp_replace(v,'^https?://','','i'), '/',1));
 host := split_part(split_part(host,'?',1),'#',1);
 tail := substring(v from length(scheme)+3+length(host)+1);
 IF tail='' THEN tail:='/'; ELSIF left(tail,1) IN ('?','#') THEN tail:='/'||tail; END IF;
 RETURN scheme||'://'||host||tail;
END $$;
REVOKE ALL ON FUNCTION public.fn_normalize_business_website(text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.fn_normalize_business_website(text) TO authenticated,service_role;
CREATE TABLE public.website_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
 user_id uuid NOT NULL, current_website text, source text NOT NULL CHECK(source IN ('signup','dashboard','profile','claim')),
 note text CHECK(length(note)<=500), status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','preview_sent','won','lost')),
 quoted_amount numeric CHECK(quoted_amount>=0 AND quoted_amount<=999999999), admin_notes text CHECK(length(admin_notes)<=5000),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.website_requests TO authenticated;
GRANT ALL ON public.website_requests TO service_role;
ALTER TABLE public.website_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY website_requests_read ON public.website_requests FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR ((select public.has_role((select auth.uid()),'admin')) AND coalesce(auth.jwt()->>'aal','')='aal2'));
CREATE POLICY website_requests_insert ON public.website_requests FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND business_id IN (SELECT id FROM public.businesses WHERE user_id=(select auth.uid())));
CREATE POLICY website_requests_admin_update ON public.website_requests FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')) AND coalesce(auth.jwt()->>'aal','')='aal2') WITH CHECK ((select public.has_role((select auth.uid()),'admin')) AND coalesce(auth.jwt()->>'aal','')='aal2');
CREATE INDEX website_requests_owner_idx ON public.website_requests(user_id,created_at DESC);
CREATE INDEX website_requests_business_idx ON public.website_requests(business_id,created_at DESC);
CREATE INDEX website_requests_status_idx ON public.website_requests(status,created_at DESC);
CREATE UNIQUE INDEX website_requests_one_open ON public.website_requests(business_id) WHERE status IN ('new','contacted','preview_sent');
CREATE OR REPLACE FUNCTION public.fn_website_request_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE owner uuid; rid uuid;
BEGIN
 SELECT user_id INTO owner FROM public.businesses WHERE id=NEW.business_id FOR UPDATE;
 IF owner IS NULL OR NEW.user_id IS DISTINCT FROM owner THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.business_id IS DISTINCT FROM OLD.business_id OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'immutable_identity'; END IF;
 ELSE
  IF NEW.status<>'new' OR NEW.quoted_amount IS NOT NULL OR NEW.admin_notes IS NOT NULL THEN RAISE EXCEPTION 'invalid_request'; END IF;
  NEW.created_at:=now();
 END IF;
 IF NEW.source NOT IN ('signup','dashboard','profile','claim') OR (NEW.source<>'dashboard' AND nullif(btrim(coalesce(NEW.note,'')),'') IS NOT NULL) OR length(coalesce(NEW.note,''))>500 THEN RAISE EXCEPTION 'invalid_request'; END IF;
 NEW.current_website:=public.fn_normalize_business_website(NEW.current_website);
 NEW.note:=nullif(btrim(coalesce(NEW.note,'')),''); NEW.updated_at:=now();
 IF TG_OP='INSERT' THEN
  SELECT id INTO rid FROM public.website_requests WHERE business_id=NEW.business_id AND status IN ('new','contacted','preview_sent');
  IF rid IS NOT NULL THEN
   UPDATE public.website_requests SET current_website=NEW.current_website, source=NEW.source, note=NEW.note WHERE id=rid;
   RETURN NULL;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER website_requests_guard BEFORE INSERT OR UPDATE ON public.website_requests FOR EACH ROW EXECUTE FUNCTION public.fn_website_request_guard();
CREATE OR REPLACE FUNCTION public.fn_website_request_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE b public.businesses%ROWTYPE; owner_email text; owner_name text; body text; subject_line text;
BEGIN
 SELECT * INTO b FROM public.businesses WHERE id=NEW.business_id;
 IF coalesce(b.is_demo,false) OR coalesce(b.is_internal,false) THEN RETURN NEW; END IF;
 SELECT u.email,coalesce(p.full_name,'') INTO owner_email,owner_name FROM auth.users u LEFT JOIN public.profiles p ON p.user_id=u.id WHERE u.id=NEW.user_id;
 subject_line:='Website request: '||regexp_replace(b.name,'[\r\n]',' ','g')||' ('||coalesce(b.category,b.industry,'')||', '||coalesce(b.city,'')||')';
 body:='Business: '||b.name||E'\nTrade: '||coalesce(b.category,b.industry,'')||E'\nCity/region: '||coalesce(b.city,'')||' '||coalesce(b.state,'')||E'\nOwner: '||coalesce(owner_name,'')||E'\nEmail: '||coalesce(owner_email,'')||E'\nPhone: '||coalesce(b.phone,'')||E'\nCurrent website: '||coalesce(NEW.current_website,'none')||E'\nSource: '||NEW.source||E'\nNote: '||coalesce(NEW.note,'')||E'\nProfile: https://revvin.co/b/'||coalesce(b.slug,'')||E'\nMini-site: https://revvin.co/site/'||coalesce(b.slug,'')||E'\nWebsites: https://revvin.co/__sa?tab=websites';
 IF NOT EXISTS(SELECT 1 FROM public.suppressed_emails WHERE lower(email)='info@revvin.co') THEN
 PERFORM public.enqueue_email('transactional_emails',jsonb_build_object('to','info@revvin.co','from','Revvin <info@revvin.co>','reply_to',coalesce(owner_email,'info@revvin.co'),'sender_domain','notify.revvin.co','subject',left(regexp_replace(subject_line,'[\r\n]',' ','g'),240),'text',body,'purpose','transactional','label','website_request_admin','unsubscribe_token',public.fn_email_unsubscribe_token('info@revvin.co'),'queued_at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'idempotency_key','website_admin:'||NEW.id::text,'message_id',gen_random_uuid()::text));
 END IF;
 IF owner_email IS NOT NULL AND NOT coalesce(b.promo_emails_opt_out,false) AND NOT EXISTS(SELECT 1 FROM public.suppressed_emails WHERE lower(email)=lower(owner_email)) THEN
 body:='Thanks. We''ll put together a free preview of a website for '||b.name||' and send it to you.';
 IF b.slug IS NOT NULL AND public.fn_site_eligible(b) THEN body:=body||' In the meantime, here is the one-page site Revvin already made from your profile: https://revvin.co/site/'||b.slug; END IF;
 PERFORM public.enqueue_email('transactional_emails',jsonb_build_object('to',owner_email,'from','Revvin <info@revvin.co>','reply_to','info@revvin.co','sender_domain','notify.revvin.co','subject','We got your website request','text',body,'purpose','transactional','label','website_request_owner','unsubscribe_token',public.fn_email_unsubscribe_token(owner_email),'queued_at',to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'idempotency_key','website_owner:'||NEW.id::text,'message_id',gen_random_uuid()::text));
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER website_requests_notify AFTER INSERT ON public.website_requests FOR EACH ROW EXECUTE FUNCTION public.fn_website_request_notify();
CREATE OR REPLACE FUNCTION public.fn_website_request(p_business_id uuid,p_source text,p_current_website text DEFAULT NULL,p_note text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE b public.businesses%ROWTYPE; rid uuid;
BEGIN
 SELECT * INTO b FROM public.businesses WHERE id=p_business_id FOR UPDATE;
 IF auth.uid() IS NULL OR b.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF p_source IS NULL OR p_source NOT IN ('signup','dashboard','profile','claim') OR length(coalesce(p_note,''))>500 OR (p_source<>'dashboard' AND nullif(btrim(coalesce(p_note,'')),'') IS NOT NULL) THEN RAISE EXCEPTION 'invalid_request'; END IF;
 IF NOT public.fn_rate_bucket_hit('website:'||b.id::text,interval '1 day',10) THEN RAISE EXCEPTION 'rate_limited'; END IF;
 SELECT id INTO rid FROM public.website_requests WHERE business_id=b.id AND status IN ('new','contacted','preview_sent');
 IF rid IS NOT NULL THEN UPDATE public.website_requests SET current_website=coalesce(p_current_website,b.website),source=p_source,note=p_note WHERE id=rid;
 ELSE INSERT INTO public.website_requests(business_id,user_id,current_website,source,note) VALUES(b.id,b.user_id,coalesce(p_current_website,b.website),p_source,p_note) RETURNING id INTO rid; END IF;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.fn_website_request(uuid,text,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.fn_website_request(uuid,text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.fn_business_signup_website() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
DECLARE m jsonb;
BEGIN
 SELECT raw_user_meta_data INTO m FROM auth.users WHERE id=NEW.user_id;
 NEW.website:=coalesce(public.fn_normalize_business_website(m->>'business_website'),NEW.website);
 RETURN NEW;
END $$;
CREATE TRIGGER business_signup_website BEFORE INSERT ON public.businesses FOR EACH ROW EXECUTE FUNCTION public.fn_business_signup_website();
CREATE OR REPLACE FUNCTION public.fn_business_signup_website_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM auth.users WHERE id=NEW.user_id AND raw_user_meta_data->>'website_preview_requested'='true') THEN
 INSERT INTO public.website_requests(business_id,user_id,current_website,source) VALUES(NEW.id,NEW.user_id,NEW.website,'signup');
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER business_signup_website_request AFTER INSERT ON public.businesses FOR EACH ROW EXECUTE FUNCTION public.fn_business_signup_website_request();
CREATE OR REPLACE FUNCTION public.fn_admin_website_requests() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_catalog AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RAISE EXCEPTION 'not_authorized'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(r)||jsonb_build_object('business_name',b.name,'business_slug',b.slug,'trade',coalesce(b.category,b.industry),'city',b.city,'region',b.state,'phone',b.phone,'owner_name',p.full_name,'owner_email',u.email) ORDER BY r.created_at DESC) FROM public.website_requests r JOIN public.businesses b ON b.id=r.business_id LEFT JOIN auth.users u ON u.id=r.user_id LEFT JOIN public.profiles p ON p.user_id=r.user_id),'[]'::jsonb);
END $$;
CREATE OR REPLACE FUNCTION public.fn_admin_website_update(p_id uuid,p_status text,p_quoted_amount numeric,p_admin_notes text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') OR coalesce(auth.jwt()->>'aal','')<>'aal2' THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF p_status IS NULL OR p_status NOT IN ('new','contacted','preview_sent','won','lost') OR length(coalesce(p_admin_notes,''))>5000 OR (p_quoted_amount IS NOT NULL AND (p_quoted_amount<0 OR p_quoted_amount>999999999)) THEN RAISE EXCEPTION 'invalid_request'; END IF;
 UPDATE public.website_requests SET status=p_status,quoted_amount=p_quoted_amount,admin_notes=nullif(btrim(coalesce(p_admin_notes,'')),'') WHERE id=p_id;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.fn_admin_website_requests(),public.fn_admin_website_update(uuid,text,numeric,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.fn_admin_website_requests(),public.fn_admin_website_update(uuid,text,numeric,text) TO authenticated;
REVOKE ALL ON FUNCTION public.fn_website_request_guard(),public.fn_website_request_notify(),public.fn_business_signup_website(),public.fn_business_signup_website_request() FROM public,anon,authenticated;
DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.fn_submit_public_capture(text,jsonb)'::regprocedure);
 d:=replace(d,'''domain_request_submitted'']','''domain_request_submitted'',''website_preview_requested'']');
 IF position('website_preview_requested' in d)=0 THEN RAISE EXCEPTION 'event list not updated'; END IF;
 EXECUTE d;
END $$;