-- REVVIN pilot, step 4: results, outcome tracking, internal reminders and the private pilot report.
-- Draft test backend only. Additive: new pilot_ tables, defaulted or nullable columns, new functions and triggers.
-- Nothing here sends anything. Reminders are internal rows, and every record is a test record.

-- ---------- Columns ----------
ALTER TABLE public.pilot_businesses ADD COLUMN acq_source text NOT NULL DEFAULT 'unknown' CHECK (acq_source IN ('unknown', 'paid', 'organic', 'referral'));
ALTER TABLE public.pilot_businesses ADD COLUMN acq_visitor uuid;
ALTER TABLE public.pilot_businesses ADD COLUMN sales_assisted boolean NOT NULL DEFAULT false;

-- A request counts as valid only when a reachable decision-maker authorized contact about the advertised service in the agreed area.
ALTER TABLE public.pilot_requests ADD COLUMN validity text NOT NULL DEFAULT 'unreviewed' CHECK (validity IN ('unreviewed', 'valid', 'not_valid'));
ALTER TABLE public.pilot_requests ADD COLUMN validity_reason text CHECK (validity_reason IN ('existing_opportunity', 'unanswered', 'not_decision_maker', 'other_service'));
ALTER TABLE public.pilot_requests ADD COLUMN validity_at timestamptz;
ALTER TABLE public.pilot_requests ADD COLUMN two_way boolean;

-- Impressions are unknown until the ad provider reports them.
ALTER TABLE public.pilot_campaigns ADD COLUMN impressions integer CHECK (impressions >= 0);
ALTER TABLE public.pilot_campaigns ADD COLUMN impressions_at timestamptz;

-- ---------- Tables ----------
-- One row per step a visitor, business or request reached. No names, contact details or typed text.
CREATE TABLE public.pilot_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  audience text NOT NULL CHECK (audience IN ('business', 'homeowner')),
  name text NOT NULL CHECK (name IN ('landing', 'draft_started', 'usable_photo', 'preview_viewed', 'saved_free', 'approval_requested', 'approved', 'checkout_started', 'paid', 'delivered',
    'form_started', 'request', 'valid_request', 'estimate', 'won', 'refunded', 'reordered', 'exit')),
  visitor_id uuid,
  business_id uuid REFERENCES public.pilot_businesses(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.pilot_orders(id) ON DELETE CASCADE,
  campaign_ref text,
  offer_id text,
  offer_version integer,
  source text CHECK (source IN ('ad', 'organic', 'referral', 'page', 'business_page', 'share', 'qr', 'estimate', 'own_ad', 'sponsored')),
  exit_reason text CHECK (exit_reason IN ('price', 'own_ads', 'low_confidence', 'no_usable_job', 'permission_friction')),
  dedupe_key text NOT NULL UNIQUE,
  -- Every pilot record is a test record. Live reports read only rows where this is false, and none can exist yet.
  test boolean NOT NULL DEFAULT true CHECK (test),
  at timestamptz NOT NULL DEFAULT now(),
  CHECK ((name = 'exit') = (exit_reason IS NOT NULL))
);
CREATE INDEX pilot_events_name_idx ON public.pilot_events (audience, name);
CREATE INDEX pilot_events_visitor_idx ON public.pilot_events (visitor_id);
CREATE INDEX pilot_events_business_idx ON public.pilot_events (business_id);
CREATE INDEX pilot_events_project_idx ON public.pilot_events (project_id, at);
CREATE INDEX pilot_events_order_idx ON public.pilot_events (order_id);

-- Internal follow-ups. A row is a note for the team; nothing is ever sent from it.
CREATE TABLE public.pilot_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.pilot_orders(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('outcome_7', 'outcome_30', 'outcome_60', 'outcome_90', 'reorder_45')),
  due_at timestamptz NOT NULL,
  done_at timestamptz,
  outcome text CHECK (outcome IN ('recorded', 'no_answer', 'declined')),
  sent boolean NOT NULL DEFAULT false CHECK (NOT sent),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, kind)
);

-- Internal costs, typed in by the team or loaded as labelled examples. Each entry belongs to one cohort and one kind, so nothing is counted twice.
CREATE TABLE public.pilot_cost_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort text NOT NULL CHECK (cohort IN ('cold', 'assisted', 'organic', 'unknown', 'repeat')),
  kind text NOT NULL CHECK (kind IN ('contractor_traffic', 'failed_free_signups', 'sales_labour', 'free_servicing', 'overhead', 'service_cost', 'handling_minutes')),
  amount_cents integer CHECK (amount_cents >= 0),
  minutes integer CHECK (minutes >= 0),
  is_example boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'handling_minutes') = (minutes IS NOT NULL)),
  CHECK ((kind <> 'handling_minutes') = (amount_cents IS NOT NULL)),
  CHECK (cohort <> 'repeat' OR kind IN ('service_cost', 'handling_minutes'))
);

REVOKE ALL ON public.pilot_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_events TO service_role;
ALTER TABLE public.pilot_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_reminders FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_reminders TO service_role;
ALTER TABLE public.pilot_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_cost_entries FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_cost_entries TO service_role;
ALTER TABLE public.pilot_cost_entries ENABLE ROW LEVEL SECURITY;

-- ---------- Helpers ----------
CREATE FUNCTION public.pilot_source_group(p_source text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE p_source WHEN 'sponsored' THEN 'paid' WHEN 'share' THEN 'self_shared' WHEN 'qr' THEN 'self_shared' WHEN 'estimate' THEN 'self_shared'
    WHEN 'referral' THEN 'referral' WHEN 'own_ad' THEN 'own_ad' ELSE 'independent' END
$$;

CREATE FUNCTION public.pilot_cohort(b public.pilot_businesses) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN b.sales_assisted THEN 'assisted' WHEN b.acq_source = 'paid' THEN 'cold' WHEN b.acq_source IN ('organic', 'referral') THEN 'organic' ELSE 'unknown' END
$$;

-- What a request counts as. Spam and repeats within 30 days are excluded by the server whatever anyone records.
CREATE FUNCTION public.pilot_request_class(r public.pilot_requests) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN r.status = 'invalid' THEN 'spam_or_invalid'
    WHEN r.status = 'duplicate' OR EXISTS (SELECT 1 FROM pilot_requests x WHERE x.business_id = r.business_id AND x.contact_value = r.contact_value AND x.id <> r.id
        AND x.created_at < r.created_at AND x.created_at > r.created_at - interval '30 days') THEN 'duplicate_30d'
    WHEN r.validity = 'not_valid' THEN r.validity_reason
    WHEN r.status = 'unanswered' THEN 'unanswered'
    WHEN r.validity = 'valid' THEN 'valid'
    ELSE 'unreviewed' END
$$;

-- The order a sponsored request belongs to: the latest one launched for that project before the request arrived.
CREATE FUNCTION public.pilot_request_order(r public.pilot_requests) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.id FROM pilot_orders o WHERE r.source = 'sponsored' AND o.project_id = r.project_id AND o.launched_at IS NOT NULL AND o.launched_at <= r.created_at ORDER BY o.launched_at DESC LIMIT 1
$$;

CREATE FUNCTION public.pilot_ev(p_audience text, p_name text, p_business uuid, p_project uuid, p_order uuid, p_source text, p_key text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders;
BEGIN
  IF p_order IS NOT NULL THEN SELECT * INTO o FROM pilot_orders WHERE id = p_order; END IF;
  INSERT INTO pilot_events (audience, name, visitor_id, business_id, project_id, order_id, campaign_ref, offer_id, offer_version, source, dedupe_key)
    VALUES (p_audience, p_name, CASE WHEN p_audience = 'business' THEN (SELECT acq_visitor FROM pilot_businesses WHERE id = p_business) END, p_business, p_project, p_order,
      (SELECT provider_ref FROM pilot_campaigns WHERE order_id = p_order), o.offer_id, o.offer_version, p_source, p_key)
    ON CONFLICT (dedupe_key) DO NOTHING;
END $$;

-- ---------- Server-side steps, recorded where they happen ----------
CREATE FUNCTION public.pilot_trg_version() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.version_no = 1 THEN PERFORM pilot_ev('business', 'saved_free', (SELECT business_id FROM pilot_projects WHERE id = NEW.project_id), NEW.project_id, NULL, NULL, 'saved:' || NEW.project_id); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pilot_events_version AFTER INSERT ON public.pilot_project_versions FOR EACH ROW EXECUTE FUNCTION public.pilot_trg_version();

CREATE FUNCTION public.pilot_trg_link() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.kind = 'review' THEN PERFORM pilot_ev('business', 'approval_requested', (SELECT business_id FROM pilot_projects WHERE id = NEW.project_id), NEW.project_id, NULL, NULL, 'asked:' || NEW.version_id); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pilot_events_link AFTER INSERT ON public.pilot_links FOR EACH ROW EXECUTE FUNCTION public.pilot_trg_link();

CREATE FUNCTION public.pilot_trg_permission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_ev('business', 'approved', (SELECT business_id FROM pilot_projects WHERE id = NEW.project_id), NEW.project_id, NULL, NULL, 'approved:' || NEW.version_id);
  RETURN NEW;
END $$;
CREATE TRIGGER pilot_events_permission AFTER INSERT ON public.pilot_permissions FOR EACH ROW EXECUTE FUNCTION public.pilot_trg_permission();

CREATE FUNCTION public.pilot_trg_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM pilot_ev('business', 'checkout_started', NEW.business_id, NEW.project_id, NEW.id, NULL, 'checkout:' || NEW.id);
    RETURN NEW;
  END IF;
  IF NEW.state = 'delivering' AND OLD.state <> 'delivering' THEN PERFORM pilot_ev('business', 'delivered', NEW.business_id, NEW.project_id, NEW.id, NULL, 'delivered:' || NEW.id); END IF;
  -- Outcome follow-ups start when a campaign that actually ran comes to an end.
  IF OLD.ended_at IS NULL AND NEW.ended_at IS NOT NULL AND EXISTS (SELECT 1 FROM pilot_order_events e WHERE e.order_id = NEW.id AND e.to_state = 'delivering') THEN
    INSERT INTO pilot_reminders (order_id, kind, due_at)
      SELECT NEW.id, k.kind, NEW.ended_at + make_interval(days => k.days) FROM (VALUES ('outcome_7', 7), ('outcome_30', 30), ('reorder_45', 45), ('outcome_60', 60), ('outcome_90', 90)) k(kind, days)
      ON CONFLICT (order_id, kind) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pilot_events_order AFTER INSERT OR UPDATE ON public.pilot_orders FOR EACH ROW EXECUTE FUNCTION public.pilot_trg_order();

-- A payment counts once per order however many times its confirmation arrives.
CREATE FUNCTION public.pilot_trg_payment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders;
BEGIN
  IF NEW.status = 'succeeded' AND (TG_OP = 'INSERT' OR OLD.status <> 'succeeded') THEN
    SELECT * INTO o FROM pilot_orders WHERE id = NEW.order_id;
    PERFORM pilot_ev('business', 'paid', o.business_id, o.project_id, o.id, NULL, 'paid:' || o.id);
    IF EXISTS (SELECT 1 FROM pilot_payments p JOIN pilot_orders x ON x.id = p.order_id WHERE x.business_id = o.business_id AND x.id <> o.id AND p.status = 'succeeded') THEN
      PERFORM pilot_ev('business', 'reordered', o.business_id, o.project_id, o.id, NULL, 'reordered:' || o.id);
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pilot_events_payment AFTER INSERT OR UPDATE ON public.pilot_payments FOR EACH ROW EXECUTE FUNCTION public.pilot_trg_payment();

CREATE FUNCTION public.pilot_trg_refund() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders;
BEGIN
  IF NEW.status = 'settled' AND (TG_OP = 'INSERT' OR OLD.status <> 'settled') THEN
    SELECT * INTO o FROM pilot_orders WHERE id = NEW.order_id;
    PERFORM pilot_ev('business', 'refunded', o.business_id, o.project_id, o.id, NULL, 'refunded:' || NEW.id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pilot_events_refund AFTER INSERT OR UPDATE ON public.pilot_refunds FOR EACH ROW EXECUTE FUNCTION public.pilot_trg_refund();

CREATE FUNCTION public.pilot_trg_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ord uuid := pilot_request_order(NEW);
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM pilot_ev('homeowner', 'request', NEW.business_id, NEW.project_id, ord, NEW.source, 'request:' || NEW.id);
    RETURN NEW;
  END IF;
  IF pilot_request_class(NEW) = 'valid' THEN PERFORM pilot_ev('homeowner', 'valid_request', NEW.business_id, NEW.project_id, ord, NEW.source, 'valid:' || NEW.id);
  ELSE DELETE FROM pilot_events WHERE dedupe_key = 'valid:' || NEW.id; END IF;
  IF NEW.status = 'estimate_issued' AND OLD.status <> 'estimate_issued' THEN PERFORM pilot_ev('homeowner', 'estimate', NEW.business_id, NEW.project_id, ord, NEW.source, 'estimate:' || NEW.id); END IF;
  IF NEW.status = 'won' AND OLD.status <> 'won' THEN PERFORM pilot_ev('homeowner', 'won', NEW.business_id, NEW.project_id, ord, NEW.source, 'won:' || NEW.id); END IF;
  IF NEW.status <> 'won' AND OLD.status = 'won' THEN DELETE FROM pilot_events WHERE dedupe_key = 'won:' || NEW.id; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pilot_events_request AFTER INSERT OR UPDATE ON public.pilot_requests FOR EACH ROW EXECUTE FUNCTION public.pilot_trg_request();

-- ---------- Steps a browser reports ----------
-- An anonymous random id, a fixed step name and a fixed source. Anything else is refused. No text a person typed can be stored here.
CREATE FUNCTION public.pilot_event_record(p_visitor uuid, p_audience text, p_name text, p_source text, p_slug text, p_exit_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pp pilot_public_projects; f pilot_offers; ord pilot_orders; src text; k text;
BEGIN
  PERFORM pilot_guard();
  IF p_visitor IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  IF (SELECT count(*) FROM pilot_events WHERE visitor_id = p_visitor) >= 200 THEN RETURN; END IF;
  IF p_audience = 'business' THEN
    IF p_name NOT IN ('landing', 'draft_started', 'usable_photo', 'preview_viewed', 'exit') OR p_name IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    IF p_name = 'landing' THEN
      src := coalesce(p_source, 'organic');
      IF src NOT IN ('ad', 'organic', 'referral') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    END IF;
    IF p_name = 'exit' AND (p_exit_reason IS NULL OR p_exit_reason NOT IN ('price', 'own_ads', 'low_confidence', 'no_usable_job', 'permission_friction')) THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    -- The offer a visitor sees before any account exists is the default one.
    SELECT * INTO f FROM pilot_offers WHERE is_default AND active LIMIT 1;
    INSERT INTO pilot_events (audience, name, visitor_id, offer_id, offer_version, source, exit_reason, dedupe_key)
      VALUES ('business', p_name, p_visitor, f.id, f.version, src, CASE WHEN p_name = 'exit' THEN p_exit_reason END, 'v:' || p_visitor || ':' || p_name)
      ON CONFLICT (dedupe_key) DO UPDATE SET exit_reason = excluded.exit_reason, at = now() WHERE pilot_events.name = 'exit';
  ELSIF p_audience = 'homeowner' THEN
    IF p_name NOT IN ('landing', 'form_started') OR p_name IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    src := coalesce(p_source, 'page');
    IF src NOT IN ('page', 'business_page', 'share', 'qr', 'estimate', 'own_ad', 'sponsored', 'referral') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO pp FROM pilot_public_projects WHERE slug = p_slug;
    IF pp.project_id IS NULL THEN RETURN; END IF;
    IF src = 'sponsored' THEN
      IF NOT pp.paid_ok THEN src := 'page';
      ELSE SELECT * INTO ord FROM pilot_orders WHERE project_id = pp.project_id AND state IN ('delivering', 'pause_requested') LIMIT 1; END IF;
    END IF;
    k := 'h:' || p_visitor || ':' || p_name || ':' || pp.project_id || ':' || src || ':' || current_date;
    INSERT INTO pilot_events (audience, name, visitor_id, business_id, project_id, order_id, campaign_ref, offer_id, offer_version, source, dedupe_key)
      VALUES ('homeowner', p_name, p_visitor, pp.business_id, pp.project_id, ord.id, (SELECT provider_ref FROM pilot_campaigns WHERE order_id = ord.id), ord.offer_id, ord.offer_version, src, k)
      ON CONFLICT (dedupe_key) DO NOTHING;
  ELSE RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001';
  END IF;
END $$;

-- Ties a new business to the anonymous visitor that created it, so its first source is known. Set once.
CREATE FUNCTION public.pilot_acquisition_link(p_token text, p_visitor uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); src text;
BEGIN
  IF p_visitor IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  SELECT CASE e.source WHEN 'ad' THEN 'paid' WHEN 'referral' THEN 'referral' ELSE 'organic' END INTO src FROM pilot_events e
    WHERE e.visitor_id = p_visitor AND e.audience = 'business' AND e.name = 'landing' ORDER BY e.at LIMIT 1;
  UPDATE pilot_businesses SET acq_visitor = p_visitor, acq_source = coalesce(src, 'unknown') WHERE id = biz AND acq_visitor IS NULL AND acq_source = 'unknown' AND NOT fixture;
  RETURN jsonb_build_object('source', (SELECT acq_source FROM pilot_businesses WHERE id = biz));
END $$;

-- ---------- Recording whether a request was valid ----------
CREATE FUNCTION public.pilot_request_qualify(p_token text, p_request_id uuid, p_reachable boolean, p_decision_maker boolean, p_service_match boolean, p_existing_open boolean, p_two_way boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); r pilot_requests; v text := 'unreviewed'; why text;
BEGIN
  SELECT * INTO r FROM pilot_requests WHERE id = p_request_id AND business_id = biz FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  IF p_existing_open IS TRUE THEN v := 'not_valid'; why := 'existing_opportunity';
  ELSIF p_reachable IS FALSE THEN v := 'not_valid'; why := 'unanswered';
  ELSIF p_decision_maker IS FALSE THEN v := 'not_valid'; why := 'not_decision_maker';
  ELSIF p_service_match IS FALSE THEN v := 'not_valid'; why := 'other_service';
  -- Contact permission and the area were checked when the request was saved. Every other answer must be a yes.
  ELSIF p_reachable AND p_decision_maker AND p_service_match AND p_existing_open IS FALSE AND r.authorized_at IS NOT NULL THEN v := 'valid';
  END IF;
  UPDATE pilot_requests SET validity = v, validity_reason = why, validity_at = now(), two_way = p_two_way, updated_at = now() WHERE id = r.id RETURNING * INTO r;
  RETURN jsonb_build_object('validity', v, 'counts_as', pilot_request_class(r));
END $$;

-- ---------- The contractor's results ----------
CREATE FUNCTION public.pilot_results(p_token text, p_order_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); o pilot_orders; c pilot_campaigns; b pilot_businesses; started timestamptz; since timestamptz; paid integer; settled integer; pending integer;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE id = p_order_id AND business_id = biz;
  IF o.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO b FROM pilot_businesses WHERE id = biz;
  SELECT * INTO c FROM pilot_campaigns WHERE order_id = o.id;
  SELECT min(at) INTO started FROM pilot_order_events WHERE order_id = o.id AND to_state = 'delivering';
  since := coalesce(started, o.created_at);
  SELECT coalesce(sum(amount_cents), 0) INTO paid FROM pilot_payments WHERE order_id = o.id AND status = 'succeeded';
  SELECT coalesce(sum(amount_cents) FILTER (WHERE status = 'settled'), 0), coalesce(sum(amount_cents) FILTER (WHERE status <> 'settled'), 0) INTO settled, pending FROM pilot_refunds WHERE order_id = o.id;
  RETURN jsonb_build_object('order_id', o.id, 'state', o.state, 'project_id', o.project_id, 'project_slug', (SELECT slug FROM pilot_projects WHERE id = o.project_id), 'headline', o.creative->>'headline',
    'business', b.name, 'sample', b.fixture, 'simulated', true, 'cutoff', now(), 'delivery_started_at', started, 'delivery_ended_at', CASE WHEN started IS NOT NULL THEN o.ended_at END,
    'active_seconds', pilot_order_live_seconds(o.id), 'active_days', o.active_days, 'area_label', o.area_label,
    'total_cents', o.total_cents, 'media_cents', o.media_cents, 'fee_cents', o.fee_cents, 'paid_cents', paid,
    'spend_cents', CASE WHEN c.spend_confirmed_at IS NOT NULL THEN c.spend_cents END, 'spend_confirmed_at', c.spend_confirmed_at,
    'credits_cents', 0, 'refunds_settled_cents', settled, 'refunds_pending_cents', pending, 'net_cents', paid - settled,
    'impressions', c.impressions, 'landing_visits', CASE WHEN started IS NOT NULL THEN c.landing_visits END, 'phone_reveals', NULL,
    'paid', (SELECT jsonb_build_object('forms', count(*), 'two_way', count(*) FILTER (WHERE x.two_way), 'two_way_unknown', count(*) FILTER (WHERE x.two_way IS NULL),
        'valid', count(*) FILTER (WHERE x.cls = 'valid'), 'unreviewed', count(*) FILTER (WHERE x.cls = 'unreviewed'), 'unanswered', count(*) FILTER (WHERE x.cls = 'unanswered'),
        'spam_or_invalid', count(*) FILTER (WHERE x.cls = 'spam_or_invalid'), 'duplicate_30d', count(*) FILTER (WHERE x.cls = 'duplicate_30d'), 'existing_opportunity', count(*) FILTER (WHERE x.cls = 'existing_opportunity'),
        'not_decision_maker', count(*) FILTER (WHERE x.cls = 'not_decision_maker'), 'other_service', count(*) FILTER (WHERE x.cls = 'other_service'),
        'estimates', count(*) FILTER (WHERE x.estimated), 'won', count(*) FILTER (WHERE x.status = 'won'))
      FROM (SELECT r.two_way, r.status, pilot_request_class(r) AS cls, EXISTS (SELECT 1 FROM pilot_request_events e WHERE e.request_id = r.id AND e.status = 'estimate_issued') AS estimated
        FROM pilot_requests r WHERE r.project_id = o.project_id AND r.source = 'sponsored' AND started IS NOT NULL AND r.created_at >= started) x),
    'sources', (SELECT jsonb_agg(jsonb_build_object('group', g.grp,
        'visits', CASE WHEN g.grp = 'paid' THEN CASE WHEN started IS NOT NULL THEN c.landing_visits END
          ELSE (SELECT count(*) FROM pilot_events e WHERE e.audience = 'homeowner' AND e.name = 'landing' AND e.project_id = o.project_id AND e.at >= since AND pilot_source_group(e.source) = g.grp) END,
        'requests', (SELECT count(*) FROM pilot_requests r WHERE r.project_id = o.project_id AND r.created_at >= since AND pilot_source_group(r.source) = g.grp AND (g.grp <> 'paid' OR started IS NOT NULL)),
        'valid', (SELECT count(*) FROM pilot_requests r WHERE r.project_id = o.project_id AND r.created_at >= since AND pilot_source_group(r.source) = g.grp AND (g.grp <> 'paid' OR started IS NOT NULL) AND pilot_request_class(r) = 'valid')) ORDER BY g.ord)
      FROM (VALUES ('paid', 1), ('self_shared', 2), ('referral', 3), ('own_ad', 4), ('independent', 5)) g(grp, ord)));
END $$;

-- ---------- The private pilot report ----------
CREATE FUNCTION public.pilot_report(p_token text, p_scope text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE live boolean;
BEGIN
  PERFORM pilot_operator(p_token);
  IF p_scope IS NULL OR p_scope NOT IN ('test', 'live') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  live := p_scope = 'live';
  RETURN jsonb_build_object('scope', p_scope, 'generated_at', now(),
    'funnel', coalesce((SELECT jsonb_object_agg(x.k, x.n) FROM (SELECT audience || ':' || name AS k, count(*) AS n FROM pilot_events WHERE test <> live GROUP BY 1) x), '{}'::jsonb),
    'exits', coalesce((SELECT jsonb_object_agg(x.exit_reason, x.n) FROM (SELECT exit_reason, count(*) AS n FROM pilot_events WHERE name = 'exit' AND test <> live GROUP BY 1) x), '{}'::jsonb),
    'visitors', coalesce((SELECT jsonb_object_agg(x.source, x.n) FROM (SELECT source, count(DISTINCT visitor_id) AS n FROM pilot_events WHERE audience = 'business' AND name = 'landing' AND test <> live GROUP BY 1) x), '{}'::jsonb),
    'businesses', coalesce((SELECT jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'fixture', b.fixture, 'cohort', pilot_cohort(b), 'acq_source', b.acq_source, 'sales_assisted', b.sales_assisted,
        'projects', (SELECT count(*) FROM pilot_projects p WHERE p.business_id = b.id),
        'orders', coalesce((SELECT jsonb_agg(jsonb_build_object('id', o.id, 'state', o.state, 'paid_cents', pay.amount_cents, 'paid_at', pay.confirmed_at, 'processor_fee_cents', pay.processor_fee_cents,
            'media_cents', o.media_cents, 'fee_cents', o.fee_cents,
            'spend_cents', CASE WHEN c.order_id IS NULL THEN 0 WHEN c.spend_confirmed_at IS NOT NULL THEN c.spend_cents END,
            'refunds_settled_cents', (SELECT coalesce(sum(r.amount_cents), 0) FROM pilot_refunds r WHERE r.order_id = o.id AND r.status = 'settled'),
            'refunds_open_cents', (SELECT coalesce(sum(r.amount_cents), 0) FROM pilot_refunds r WHERE r.order_id = o.id AND r.status <> 'settled'),
            'ended_at', o.ended_at, 'delivered', EXISTS (SELECT 1 FROM pilot_order_events e WHERE e.order_id = o.id AND e.to_state = 'delivering'),
            'valid_requests', (SELECT count(*) FROM pilot_requests r WHERE pilot_request_order(r) = o.id AND pilot_request_class(r) = 'valid')) ORDER BY pay.confirmed_at, o.id)
          FROM pilot_orders o JOIN pilot_payments pay ON pay.order_id = o.id AND pay.status = 'succeeded' AND pay.simulated <> live LEFT JOIN pilot_campaigns c ON c.order_id = o.id WHERE o.business_id = b.id), '[]'::jsonb)) ORDER BY b.created_at, b.id)
      FROM pilot_businesses b WHERE NOT live OR EXISTS (SELECT 1 FROM pilot_orders o JOIN pilot_payments pay ON pay.order_id = o.id WHERE o.business_id = b.id AND pay.status = 'succeeded' AND NOT pay.simulated)), '[]'::jsonb),
    'costs', CASE WHEN live THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(jsonb_build_object('id', k.id, 'cohort', k.cohort, 'kind', k.kind, 'amount_cents', k.amount_cents, 'minutes', k.minutes, 'is_example', k.is_example) ORDER BY k.created_at, k.id) FROM pilot_cost_entries k), '[]'::jsonb) END,
    'reminders', CASE WHEN live THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(jsonb_build_object('id', m.id, 'order_id', m.order_id, 'business', b.name, 'kind', m.kind, 'due_at', m.due_at, 'done_at', m.done_at, 'outcome', m.outcome,
        'due', m.due_at <= now(), 'sent', m.sent,
        'reordered', CASE WHEN m.kind <> 'reorder_45' THEN NULL WHEN EXISTS (SELECT 1 FROM pilot_orders x JOIN pilot_payments p ON p.order_id = x.id AND p.status = 'succeeded'
            WHERE x.business_id = o.business_id AND x.id <> o.id AND p.confirmed_at > o.ended_at AND p.confirmed_at <= m.due_at) THEN true WHEN m.due_at <= now() THEN false END) ORDER BY m.due_at, m.id)
      FROM pilot_reminders m JOIN pilot_orders o ON o.id = m.order_id JOIN pilot_businesses b ON b.id = o.business_id), '[]'::jsonb) END);
END $$;

-- Team actions on the report. Costs are typed in or loaded as labelled examples; nothing is filled in on its own.
CREATE FUNCTION public.pilot_report_act(p_token text, p_action text, p_id uuid, p_value text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE co text; ki text; n integer;
BEGIN
  PERFORM pilot_operator(p_token);
  CASE p_action
  WHEN 'cost_add' THEN
    co := split_part(p_value, ':', 1); ki := split_part(p_value, ':', 2);
    IF split_part(p_value, ':', 3) !~ '^\d{1,8}$' THEN RAISE EXCEPTION 'invalid_amount' USING ERRCODE = 'P0001'; END IF;
    n := split_part(p_value, ':', 3)::integer;
    IF co NOT IN ('cold', 'assisted', 'organic', 'unknown', 'repeat') OR ki NOT IN ('contractor_traffic', 'failed_free_signups', 'sales_labour', 'free_servicing', 'overhead', 'service_cost', 'handling_minutes')
      OR (co = 'repeat' AND ki NOT IN ('service_cost', 'handling_minutes')) THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    INSERT INTO pilot_cost_entries (cohort, kind, amount_cents, minutes, is_example) VALUES (co, ki, CASE WHEN ki <> 'handling_minutes' THEN n END, CASE WHEN ki = 'handling_minutes' THEN n END, false);
  WHEN 'cost_examples' THEN
    DELETE FROM pilot_cost_entries WHERE is_example;
    INSERT INTO pilot_cost_entries (cohort, kind, amount_cents, minutes, is_example) VALUES
      ('cold', 'contractor_traffic', 4500, NULL, true), ('cold', 'failed_free_signups', 1000, NULL, true), ('cold', 'sales_labour', 1000, NULL, true),
      ('cold', 'free_servicing', 500, NULL, true), ('cold', 'overhead', 500, NULL, true), ('cold', 'service_cost', 2900, NULL, true), ('cold', 'handling_minutes', NULL, 25, true);
  WHEN 'cost_delete' THEN DELETE FROM pilot_cost_entries WHERE id = p_id;
  WHEN 'cost_clear_examples' THEN DELETE FROM pilot_cost_entries WHERE is_example;
  WHEN 'assisted' THEN
    IF p_value NOT IN ('on', 'off') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_businesses SET sales_assisted = (p_value = 'on') WHERE id = p_id;
  WHEN 'reminder_done' THEN
    IF p_value NOT IN ('recorded', 'no_answer', 'declined') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_reminders SET done_at = now(), outcome = p_value WHERE id = p_id AND due_at <= now();
    IF NOT FOUND THEN RAISE EXCEPTION 'not_due' USING ERRCODE = 'P0001'; END IF;
  ELSE RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001';
  END CASE;
  RETURN jsonb_build_object('result', 'ok');
END $$;

-- Tester stand-ins for the ad provider's impression report, the calendar and where a business first came from.
CREATE FUNCTION public.pilot_report_sim(p_token text, p_action text, p_id uuid, p_value text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_tester(p_token);
  CASE p_action
  WHEN 'impressions' THEN
    IF p_value !~ '^\d{1,8}$' THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_campaigns SET impressions = p_value::integer, impressions_at = now() WHERE order_id = p_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
  WHEN 'age_reminders' THEN
    IF p_value !~ '^\d{1,3}$' THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    -- Moves the end of delivery into the past, with everything measured from it.
    UPDATE pilot_reminders SET due_at = due_at - make_interval(days => p_value::integer) WHERE order_id = p_id;
    UPDATE pilot_orders SET ended_at = ended_at - make_interval(days => p_value::integer) WHERE id = p_id AND ended_at IS NOT NULL;
  WHEN 'acq_source' THEN
    IF p_value NOT IN ('unknown', 'paid', 'organic', 'referral') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_businesses SET acq_source = p_value WHERE id = p_id;
  WHEN 'reset_reports' THEN
    DELETE FROM pilot_events WHERE business_id IS NULL;
    DELETE FROM pilot_cost_entries WHERE created_at IS NOT NULL;
    UPDATE pilot_businesses SET acq_source = 'unknown', acq_visitor = NULL, sales_assisted = false WHERE fixture;
  ELSE RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001';
  END CASE;
  RETURN jsonb_build_object('result', 'ok');
END $$;

-- A link a past customer passes on is its own source, so its requests are not mixed with anything else. No reward is attached to it.
CREATE OR REPLACE FUNCTION public.pilot_submit_request(p_slug text, p_source text, p_name text, p_postal text, p_work text, p_timeframe text, p_method text, p_value text, p_authorized boolean, p_key uuid, p_trap text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pp pilot_public_projects; r pilot_requests; postal text; val text; dup uuid; ref text; st text := 'received';
BEGIN
  PERFORM pilot_guard();
  IF p_key IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  -- A retry of the same submission returns the first result and delivers nothing new.
  SELECT * INTO r FROM pilot_requests WHERE idempotency_key = p_key;
  IF r.id IS NOT NULL THEN RETURN jsonb_build_object('reference', r.reference, 'repeat', true); END IF;
  -- The recipient comes from the approved project, never from the caller.
  SELECT * INTO pp FROM pilot_public_projects WHERE slug = p_slug;
  IF pp.project_id IS NULL THEN RAISE EXCEPTION 'project_unavailable' USING ERRCODE = 'P0001'; END IF;
  IF p_source NOT IN ('page', 'business_page', 'share', 'qr', 'estimate', 'own_ad', 'sponsored', 'referral') OR p_source IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  IF p_source = 'sponsored' AND NOT pp.paid_ok THEN RAISE EXCEPTION 'project_unavailable' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(p_trap, '') <> '' THEN RAISE EXCEPTION 'request_refused' USING ERRCODE = 'P0001'; END IF;
  IF p_authorized IS DISTINCT FROM true THEN RAISE EXCEPTION 'authorization_required' USING ERRCODE = 'P0001'; END IF;
  IF length(trim(coalesce(p_name, ''))) NOT BETWEEN 2 AND 80 OR p_name ~* '(https?://|www\.)' THEN RAISE EXCEPTION 'invalid_name' USING ERRCODE = 'P0001'; END IF;
  postal := pilot_postal(p_postal);
  IF postal IS NULL THEN RAISE EXCEPTION 'invalid_postal' USING ERRCODE = 'P0001'; END IF;
  IF NOT pilot_postal_in_metro(postal, pp.metro) THEN RAISE EXCEPTION 'postal_outside_area' USING ERRCODE = 'P0001'; END IF;
  IF length(trim(coalesce(p_work, ''))) NOT BETWEEN 10 AND 600 THEN RAISE EXCEPTION 'invalid_work' USING ERRCODE = 'P0001'; END IF;
  IF p_work ~* '(https?://|www\.|<a\s|\[url)' OR p_work ~ '(.)\1{9,}' THEN RAISE EXCEPTION 'request_refused' USING ERRCODE = 'P0001'; END IF;
  IF p_timeframe NOT IN ('asap', 'within_month', 'one_to_three_months', 'planning') OR p_timeframe IS NULL THEN RAISE EXCEPTION 'invalid_timeframe' USING ERRCODE = 'P0001'; END IF;
  IF p_method = 'email' THEN
    val := lower(trim(coalesce(p_value, '')));
    IF val !~ '^[a-z0-9._%+\-]+@[a-z0-9\-]+(\.[a-z0-9\-]+)+$' OR length(val) > 254 THEN RAISE EXCEPTION 'invalid_contact' USING ERRCODE = 'P0001'; END IF;
  ELSIF p_method IN ('phone', 'text') THEN
    val := regexp_replace(coalesce(p_value, ''), '\D', '', 'g');
    IF length(val) = 11 AND left(val, 1) = '1' THEN val := right(val, 10); END IF;
    IF val !~ '^[2-9]\d{9}$' THEN RAISE EXCEPTION 'invalid_contact' USING ERRCODE = 'P0001'; END IF;
  ELSE RAISE EXCEPTION 'invalid_contact' USING ERRCODE = 'P0001'; END IF;
  IF pilot_flag('fail_saves') THEN RAISE EXCEPTION 'pilot_save_failed' USING ERRCODE = 'P0001'; END IF;
  -- The same person asking the same business again within a day is kept, marked duplicate, and not delivered twice.
  SELECT id INTO dup FROM pilot_requests WHERE business_id = pp.business_id AND contact_value = val AND status <> 'duplicate' AND created_at > now() - interval '24 hours' ORDER BY created_at LIMIT 1;
  IF dup IS NOT NULL THEN st := 'duplicate'; END IF;
  ref := 'RV-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
  INSERT INTO pilot_requests (reference, project_id, business_id, version_id, source, name, postal_code, work_needed, timeframe, contact_method, contact_value, authorized_at, idempotency_key, status, status_reason, duplicate_of)
    VALUES (ref, pp.project_id, pp.business_id, pp.version_id, p_source, trim(p_name), postal, trim(p_work), p_timeframe, p_method, val, now(), p_key, st, CASE WHEN dup IS NOT NULL THEN 'Same contact within 24 hours' END, dup)
    RETURNING * INTO r;
  INSERT INTO pilot_request_events (request_id, status, reason) VALUES (r.id, st, r.status_reason);
  IF dup IS NULL THEN
    IF pilot_flag('notify_fail') THEN
      INSERT INTO pilot_notifications (request_id, business_id, status, attempts, last_error) VALUES (r.id, pp.business_id, 'failed', 1, 'sandbox_sink_unavailable');
    ELSE
      INSERT INTO pilot_notifications (request_id, business_id, status, attempts, delivered_at) VALUES (r.id, pp.business_id, 'delivered', 1, now());
    END IF;
  END IF;
  RETURN jsonb_build_object('reference', r.reference, 'repeat', false);
EXCEPTION WHEN unique_violation THEN
  SELECT * INTO r FROM pilot_requests WHERE idempotency_key = p_key;
  IF r.id IS NULL THEN RAISE; END IF;
  RETURN jsonb_build_object('reference', r.reference, 'repeat', true);
END $$;

-- Only the entry points are callable. Helpers and triggers stay internal.
REVOKE ALL ON FUNCTION public.pilot_source_group(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_source_group(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_cohort(public.pilot_businesses) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_cohort(public.pilot_businesses) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_request_class(public.pilot_requests) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_request_class(public.pilot_requests) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_request_order(public.pilot_requests) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_request_order(public.pilot_requests) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_ev(text, text, uuid, uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_ev(text, text, uuid, uuid, uuid, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_trg_version() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_trg_version() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_trg_link() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_trg_link() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_trg_permission() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_trg_permission() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_trg_order() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_trg_order() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_trg_payment() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_trg_payment() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_trg_refund() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_trg_refund() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_trg_request() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_trg_request() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_event_record(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_event_record(uuid, text, text, text, text, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_acquisition_link(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_acquisition_link(text, uuid) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_request_qualify(text, uuid, boolean, boolean, boolean, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_request_qualify(text, uuid, boolean, boolean, boolean, boolean, boolean) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_results(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_results(text, uuid) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_report(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_report(text, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_report_act(text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_report_act(text, text, uuid, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_report_sim(text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_report_sim(text, text, uuid, text) TO anon, authenticated, service_role;
