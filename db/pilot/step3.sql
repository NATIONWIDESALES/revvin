-- REVVIN pilot, step 3: offer catalogue, order ledger, campaign state machine, simulators.
-- Additive only, pilot_ objects only. Nothing here moves money or contacts an outside service:
-- the payment processor and the ad provider are simulated inside these tables.
-- Every table has row level security on and no policy. Rollback: db/pilot/step3_rollback.sql.

ALTER TABLE public.pilot_actors DROP CONSTRAINT pilot_actors_role_check;
ALTER TABLE public.pilot_actors ADD CONSTRAINT pilot_actors_role_check CHECK (role IN ('owner', 'tester', 'operator'));
ALTER TABLE public.pilot_businesses ADD COLUMN partner_attribution text NOT NULL DEFAULT 'none' CHECK (partner_attribution IN ('none', 'unresolved', 'cleared'));

CREATE TABLE public.pilot_offers (
  id text NOT NULL,
  version integer NOT NULL,
  total_cents integer NOT NULL CHECK (total_cents > 0),
  media_cents integer NOT NULL CHECK (media_cents > 0),
  fee_cents integer NOT NULL CHECK (fee_cents >= 0),
  currency text NOT NULL CHECK (currency = 'USD'),
  active_days integer NOT NULL CHECK (active_days BETWEEN 1 AND 30),
  trade text NOT NULL,
  metro text NOT NULL,
  area_label text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  internal_only boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id, version),
  CHECK (media_cents + fee_cents = total_cents)
);
CREATE UNIQUE INDEX pilot_offers_one_default ON public.pilot_offers (is_default) WHERE is_default AND active;

-- The catalogue itself. One purchase, no renewal. A is an internal comparison fixture.
INSERT INTO public.pilot_offers (id, version, total_cents, media_cents, fee_cents, currency, active_days, trade, metro, area_label, is_default, internal_only) VALUES
  ('B', 1, 59900, 35000, 24900, 'USD', 7, 'roofing', 'greater-phoenix', 'Greater Phoenix', true, false),
  ('A', 1, 39900, 24500, 15400, 'USD', 7, 'roofing', 'greater-phoenix', 'Greater Phoenix', false, true);

CREATE TABLE public.pilot_offer_assignments (
  business_id uuid PRIMARY KEY REFERENCES public.pilot_businesses(id) ON DELETE CASCADE,
  offer_id text NOT NULL,
  offer_version integer NOT NULL,
  assigned_by text NOT NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (offer_id, offer_version) REFERENCES public.pilot_offers(id, version)
);
CREATE INDEX pilot_offer_assignments_offer_idx ON public.pilot_offer_assignments (offer_id, offer_version);

CREATE TABLE public.pilot_ad_account (
  id integer PRIMARY KEY CHECK (id = 1),
  eligible boolean NOT NULL DEFAULT false,
  aggregate_limit_cents integer NOT NULL CHECK (aggregate_limit_cents >= 0),
  reserved_cents integer NOT NULL DEFAULT 0 CHECK (reserved_cents >= 0),
  spent_cents integer NOT NULL DEFAULT 0 CHECK (spent_cents >= 0),
  global_stop boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reserved_cents + spent_cents <= aggregate_limit_cents)
);

CREATE TABLE public.pilot_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.pilot_businesses(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  version_id uuid NOT NULL REFERENCES public.pilot_project_versions(id) ON DELETE CASCADE,
  offer_id text NOT NULL,
  offer_version integer NOT NULL,
  total_cents integer NOT NULL,
  media_cents integer NOT NULL,
  fee_cents integer NOT NULL,
  currency text NOT NULL CHECK (currency = 'USD'),
  active_days integer NOT NULL,
  area_label text NOT NULL,
  metro text NOT NULL,
  sponsor_name text NOT NULL,
  destination text NOT NULL,
  creative jsonb NOT NULL,
  permission_snapshot jsonb NOT NULL,
  state text NOT NULL CHECK (state IN ('draft', 'awaiting_rights', 'eligible', 'payment_pending', 'paid', 'in_review', 'rejected', 'scheduled', 'delivering', 'pause_requested', 'paused', 'completed', 'stopped', 'reconciled')),
  pending_action text CHECK (pending_action IN ('pause', 'stop')),
  stop_reason text,
  checkout_key uuid NOT NULL UNIQUE,
  reserved_cents integer NOT NULL DEFAULT 0 CHECK (reserved_cents >= 0),
  paid_at timestamptz,
  launched_at timestamptz,
  active_seconds integer NOT NULL DEFAULT 0,
  active_since timestamptz,
  ended_at timestamptz,
  reconciliation jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (media_cents + fee_cents = total_cents),
  FOREIGN KEY (offer_id, offer_version) REFERENCES public.pilot_offers(id, version)
);
CREATE INDEX pilot_orders_business_idx ON public.pilot_orders (business_id, created_at DESC);
CREATE INDEX pilot_orders_version_idx ON public.pilot_orders (version_id);
CREATE INDEX pilot_orders_offer_idx ON public.pilot_orders (offer_id, offer_version);
-- One open order per project: a second reservation is impossible until the first one ends.
CREATE UNIQUE INDEX pilot_orders_one_open ON public.pilot_orders (project_id) WHERE state NOT IN ('rejected', 'completed', 'stopped', 'reconciled');
CREATE INDEX pilot_orders_project_idx ON public.pilot_orders (project_id);

CREATE TABLE public.pilot_order_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.pilot_orders(id) ON DELETE CASCADE,
  from_state text,
  to_state text NOT NULL,
  kind text NOT NULL,
  actor text NOT NULL,
  note text,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_order_events_order_idx ON public.pilot_order_events (order_id, id);

CREATE TABLE public.pilot_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.pilot_orders(id) ON DELETE CASCADE,
  attempt_key uuid NOT NULL UNIQUE,
  amount_cents integer NOT NULL,
  currency text NOT NULL CHECK (currency = 'USD'),
  status text NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed')),
  processor_fee_cents integer,
  simulated boolean NOT NULL DEFAULT true CHECK (simulated),
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz
);
CREATE INDEX pilot_payments_order_idx ON public.pilot_payments (order_id);
-- An order can be paid once.
CREATE UNIQUE INDEX pilot_payments_one_success ON public.pilot_payments (order_id) WHERE status = 'succeeded';
CREATE UNIQUE INDEX pilot_payments_one_pending ON public.pilot_payments (order_id) WHERE status = 'pending';

-- The simulated processor: at most one charge per payment attempt, and its outgoing events.
CREATE TABLE public.pilot_sim_charges (
  payment_id uuid PRIMARY KEY REFERENCES public.pilot_payments(id) ON DELETE CASCADE,
  outcome text NOT NULL CHECK (outcome IN ('succeeded', 'failed')),
  amount_cents integer NOT NULL,
  fee_cents integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.pilot_payment_events (
  event_id text PRIMARY KEY,
  payment_id uuid REFERENCES public.pilot_payments(id) ON DELETE CASCADE,
  refund_id uuid,
  type text NOT NULL CHECK (type IN ('payment.succeeded', 'payment.failed', 'refund.settled')),
  amount_cents integer NOT NULL,
  fee_cents integer NOT NULL DEFAULT 0,
  delivered_at timestamptz,
  applied_at timestamptz,
  deliveries integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_payment_events_payment_idx ON public.pilot_payment_events (payment_id);

CREATE TABLE public.pilot_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.pilot_orders(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('full_non_launch', 'full_rejection', 'partial_delivery', 'unused_media')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  media_part_cents integer NOT NULL,
  fee_part_cents integer NOT NULL,
  status text NOT NULL CHECK (status IN ('due', 'submitted', 'settled')),
  basis jsonb NOT NULL,
  due_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  settled_at timestamptz
);
CREATE INDEX pilot_refunds_order_idx ON public.pilot_refunds (order_id);

CREATE TABLE public.pilot_campaigns (
  order_id uuid PRIMARY KEY REFERENCES public.pilot_orders(id) ON DELETE CASCADE,
  provider_ref text NOT NULL UNIQUE,
  spend_cents integer NOT NULL DEFAULT 0,
  spend_confirmed_at timestamptz,
  landing_visits integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- The simulated ad provider's own view of a campaign.
CREATE TABLE public.pilot_sim_campaigns (
  provider_ref text PRIMARY KEY,
  state text NOT NULL CHECK (state IN ('in_review', 'rejected', 'scheduled', 'delivering', 'paused', 'stopped')),
  spend_cents integer NOT NULL DEFAULT 0,
  reported_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.pilot_provider_calls (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid REFERENCES public.pilot_orders(id) ON DELETE CASCADE,
  method text NOT NULL,
  result text NOT NULL,
  acknowledged boolean NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_provider_calls_order_idx ON public.pilot_provider_calls (order_id, id);

CREATE TABLE public.pilot_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.pilot_orders(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('zero_visits', 'stale_spend', 'spend_over_limit', 'no_delivery', 'permission_lost')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'confirmed', 'dismissed')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX pilot_alerts_order_idx ON public.pilot_alerts (order_id);
CREATE UNIQUE INDEX pilot_alerts_one_open ON public.pilot_alerts (order_id, kind) WHERE status = 'open';

REVOKE ALL ON public.pilot_offers FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_offers TO service_role;
ALTER TABLE public.pilot_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_offer_assignments FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_offer_assignments TO service_role;
ALTER TABLE public.pilot_offer_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_ad_account FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_ad_account TO service_role;
ALTER TABLE public.pilot_ad_account ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_orders FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_orders TO service_role;
ALTER TABLE public.pilot_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_order_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_order_events TO service_role;
ALTER TABLE public.pilot_order_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_payments FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_payments TO service_role;
ALTER TABLE public.pilot_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_sim_charges FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_sim_charges TO service_role;
ALTER TABLE public.pilot_sim_charges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_payment_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_payment_events TO service_role;
ALTER TABLE public.pilot_payment_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_refunds FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_refunds TO service_role;
ALTER TABLE public.pilot_refunds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_campaigns FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_campaigns TO service_role;
ALTER TABLE public.pilot_campaigns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_sim_campaigns FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_sim_campaigns TO service_role;
ALTER TABLE public.pilot_sim_campaigns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_provider_calls FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_provider_calls TO service_role;
ALTER TABLE public.pilot_provider_calls ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_alerts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_alerts TO service_role;
ALTER TABLE public.pilot_alerts ENABLE ROW LEVEL SECURITY;

-- ---------- Helpers ----------

CREATE FUNCTION public.pilot_operator(p_token text) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE a pilot_actors;
BEGIN
  a := pilot_actor(p_token);
  IF a.role <> 'operator' THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
END $$;

CREATE FUNCTION public.pilot_order_live_seconds(p_order uuid) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (o.active_seconds + coalesce(extract(epoch FROM now() - o.active_since), 0))::integer FROM pilot_orders o WHERE o.id = p_order
$$;

-- Weekdays after a and up to b. Holidays are not modelled.
CREATE FUNCTION public.pilot_business_days(a timestamptz, b timestamptz) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT count(*)::integer FROM generate_series(a::date + 1, b::date, interval '1 day') d WHERE extract(isodow FROM d) < 6
$$;

-- The only way an order changes state. Unknown transitions are refused and every change is logged.
CREATE FUNCTION public.pilot_order_move(p_order uuid, p_to text, p_kind text, p_actor text, p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE id = p_order FOR UPDATE;
  IF (o.state || '>' || p_to) NOT IN (
    'draft>eligible', 'draft>awaiting_rights', 'awaiting_rights>eligible', 'awaiting_rights>stopped', 'eligible>awaiting_rights', 'eligible>payment_pending', 'eligible>stopped',
    'payment_pending>paid', 'payment_pending>eligible', 'payment_pending>awaiting_rights', 'paid>in_review', 'paid>stopped',
    'in_review>scheduled', 'in_review>rejected', 'in_review>pause_requested', 'scheduled>delivering', 'scheduled>pause_requested',
    'delivering>pause_requested', 'pause_requested>paused', 'pause_requested>stopped', 'pause_requested>completed', 'paused>delivering', 'paused>pause_requested',
    'rejected>reconciled', 'completed>reconciled', 'stopped>reconciled') THEN
    RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001';
  END IF;
  UPDATE pilot_orders SET state = p_to, updated_at = now(),
    -- Active time runs from the start of delivery until the provider confirms a pause or stop. Review and pauses do not count.
    active_since = CASE WHEN p_to = 'delivering' THEN now() WHEN p_to IN ('paused', 'stopped', 'completed', 'rejected') THEN NULL ELSE active_since END,
    active_seconds = CASE WHEN p_to IN ('paused', 'stopped', 'completed') AND active_since IS NOT NULL THEN active_seconds + extract(epoch FROM now() - active_since)::integer ELSE active_seconds END,
    ended_at = CASE WHEN p_to IN ('stopped', 'completed', 'rejected') THEN now() ELSE ended_at END,
    pending_action = CASE WHEN p_to = 'pause_requested' THEN pending_action ELSE NULL END
  WHERE id = p_order;
  INSERT INTO pilot_order_events (order_id, from_state, to_state, kind, actor, note) VALUES (p_order, o.state, p_to, p_kind, p_actor, left(p_note, 300));
END $$;

-- Returns budget an order holds. Spend that happened stays counted against the account.
CREATE FUNCTION public.pilot_release(p_order uuid, p_spent integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE held integer;
BEGIN
  SELECT reserved_cents INTO held FROM pilot_orders WHERE id = p_order FOR UPDATE;
  IF coalesce(held, 0) = 0 THEN RETURN; END IF;
  UPDATE pilot_ad_account SET reserved_cents = reserved_cents - held, spent_cents = spent_cents + least(greatest(coalesce(p_spent, 0), 0), held), updated_at = now() WHERE id = 1;
  UPDATE pilot_orders SET reserved_cents = 0 WHERE id = p_order;
END $$;

-- Atomic: either the whole media budget is held or nothing is.
CREATE FUNCTION public.pilot_reserve(p_order uuid, p_cents integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE pilot_ad_account SET reserved_cents = reserved_cents + p_cents, updated_at = now()
    WHERE id = 1 AND eligible AND NOT global_stop AND reserved_cents + spent_cents + p_cents <= aggregate_limit_cents;
  IF NOT FOUND THEN RAISE EXCEPTION 'budget_unavailable' USING ERRCODE = 'P0001'; END IF;
  UPDATE pilot_orders SET reserved_cents = p_cents WHERE id = p_order;
END $$;

CREATE FUNCTION public.pilot_offer_assigned(p_business uuid) RETURNS public.pilot_offers LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f pilot_offers;
BEGIN
  SELECT x.* INTO f FROM pilot_offer_assignments a JOIN pilot_offers x ON x.id = a.offer_id AND x.version = a.offer_version WHERE a.business_id = p_business AND x.active;
  IF f.id IS NOT NULL THEN RETURN f; END IF;
  SELECT * INTO f FROM pilot_offers WHERE is_default AND active;
  IF f.id IS NULL THEN RAISE EXCEPTION 'offer_unavailable' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO pilot_offer_assignments (business_id, offer_id, offer_version, assigned_by) VALUES (p_business, f.id, f.version, 'server_default')
    ON CONFLICT (business_id) DO UPDATE SET offer_id = excluded.offer_id, offer_version = excluded.offer_version, assigned_by = excluded.assigned_by, assigned_at = now();
  RETURN f;
END $$;

CREATE FUNCTION public.pilot_offer_json(f public.pilot_offers) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT jsonb_build_object('id', f.id, 'version', f.version, 'total_cents', f.total_cents, 'media_cents', f.media_cents, 'fee_cents', f.fee_cents, 'currency', f.currency, 'active_days', f.active_days, 'area_label', f.area_label)
$$;

-- The exact ad that would run, taken from the approved public version only.
CREATE FUNCTION public.pilot_creative_for(p_project uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'headline', left(CASE WHEN pp.content->>'area_label' = 'Region only' THEN pp.content->>'project_type' ELSE (pp.content->>'project_type') || ' in ' || (pp.content->>'area_label') END, 90),
    'body', left(split_part(pp.content->>'work', '. ', 1), 160),
    'asset_id', a.id, 'asset_sha', a.derivative_sha, 'version_id', pp.version_id, 'slug', pp.slug, 'business', pp.content->'business'->>'name')
  FROM pilot_public_projects pp LEFT JOIN pilot_assets a ON a.version_id = pp.version_id AND a.kind = 'after' WHERE pp.project_id = p_project
$$;

-- ---------- Simulated ad provider. No outside service is called. ----------

CREATE FUNCTION public.pilot_sim_check_eligibility() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN pilot_flag('eligibility_unknown') THEN 'unknown' WHEN pilot_flag('targeting_unsupported') THEN 'unsupported_targeting'
    WHEN NOT coalesce((SELECT eligible FROM pilot_ad_account WHERE id = 1), false) THEN 'account_not_eligible' ELSE 'ok' END
$$;
CREATE FUNCTION public.pilot_sim_validate_creative(p_creative jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN p_creative IS NULL OR (p_creative->>'asset_id') IS NULL THEN 'image_missing'
    WHEN length(coalesce(p_creative->>'headline', '')) NOT BETWEEN 3 AND 90 THEN 'headline_length'
    WHEN length(coalesce(p_creative->>'body', '')) NOT BETWEEN 10 AND 160 THEN 'body_length' ELSE 'ok' END
$$;
CREATE FUNCTION public.pilot_sim_launch(p_order uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ref text := 'sim_' || replace(p_order::text, '-', '');
BEGIN
  INSERT INTO pilot_sim_campaigns (provider_ref, state) VALUES (ref, 'in_review') ON CONFLICT (provider_ref) DO NOTHING;
  RETURN ref;
END $$;
CREATE FUNCTION public.pilot_sim_set(p_order uuid, p_state text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE pilot_sim_campaigns s SET state = p_state, updated_at = now() FROM pilot_campaigns c WHERE c.order_id = p_order AND s.provider_ref = c.provider_ref
$$;
CREATE FUNCTION public.pilot_call(p_order uuid, p_method text, p_result text, p_ack boolean) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO pilot_provider_calls (order_id, method, result, acknowledged) VALUES (p_order, p_method, p_result, p_ack)
$$;

-- ---------- Eligibility ----------

CREATE FUNCTION public.pilot_promo_checks(p_project uuid, p_business uuid, p_own_order uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pub pilot_public_projects; b pilot_businesses; acct pilot_ad_account; f pilot_offers; latest uuid; held integer := 0; prov text; cre text;
BEGIN
  SELECT * INTO b FROM pilot_businesses WHERE id = p_business;
  SELECT * INTO pub FROM pilot_public_projects WHERE project_id = p_project AND business_id = p_business;
  SELECT * INTO acct FROM pilot_ad_account WHERE id = 1;
  SELECT id INTO latest FROM pilot_project_versions WHERE project_id = p_project ORDER BY version_no DESC LIMIT 1;
  f := pilot_offer_assigned(p_business);
  IF p_own_order IS NOT NULL THEN SELECT reserved_cents INTO held FROM pilot_orders WHERE id = p_own_order; END IF;
  prov := pilot_sim_check_eligibility();
  cre := pilot_sim_validate_creative(pilot_creative_for(p_project));
  RETURN jsonb_build_array(
    jsonb_build_object('key', 'business', 'ok', b.identity_status = 'verified_test'),
    jsonb_build_object('key', 'rights', 'ok', pub.project_id IS NOT NULL AND pub.paid_ok),
    jsonb_build_object('key', 'version', 'ok', pub.project_id IS NOT NULL AND pub.version_id = latest),
    jsonb_build_object('key', 'service_area', 'ok', pub.project_id IS NOT NULL AND pub.trade = f.trade AND pub.metro = f.metro),
    jsonb_build_object('key', 'creative', 'ok', cre = 'ok', 'code', cre),
    jsonb_build_object('key', 'delivery', 'ok', prov = 'ok' AND NOT coalesce(acct.global_stop, true), 'code', CASE WHEN coalesce(acct.global_stop, true) AND prov = 'ok' THEN 'stopped' ELSE prov END),
    jsonb_build_object('key', 'budget', 'ok', acct.id IS NOT NULL AND (coalesce(held, 0) > 0 OR acct.reserved_cents + acct.spent_cents + f.media_cents <= acct.aggregate_limit_cents)),
    jsonb_build_object('key', 'attribution', 'ok', b.partner_attribution <> 'unresolved'),
    jsonb_build_object('key', 'single_order', 'ok', NOT EXISTS (SELECT 1 FROM pilot_orders o WHERE o.project_id = p_project AND o.state NOT IN ('rejected', 'completed', 'stopped', 'reconciled') AND o.id IS DISTINCT FROM p_own_order)));
END $$;

CREATE FUNCTION public.pilot_checks_ok(p_checks jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_checks) c WHERE (c->>'ok') IS DISTINCT FROM 'true')
$$;

CREATE FUNCTION public.pilot_promotion_review(p_token text, p_project_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); p pilot_projects; b pilot_businesses; f pilot_offers; o pilot_orders; checks jsonb;
BEGIN
  SELECT * INTO p FROM pilot_projects WHERE id = p_project_id AND business_id = biz;
  IF p.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO b FROM pilot_businesses WHERE id = biz;
  f := pilot_offer_assigned(biz);
  SELECT * INTO o FROM pilot_orders WHERE project_id = p.id ORDER BY created_at DESC LIMIT 1;
  checks := pilot_promo_checks(p.id, biz, NULL);
  RETURN jsonb_build_object('project_id', p.id, 'slug', p.slug, 'offer', pilot_offer_json(f), 'checks', checks, 'eligible', pilot_checks_ok(checks),
    'creative', pilot_creative_for(p.id), 'sponsor', b.name, 'destination', '/pilot/work/' || p.slug || '?src=sponsored',
    'project_type', (SELECT project_type FROM pilot_project_versions WHERE project_id = p.id ORDER BY version_no DESC LIMIT 1),
    'order', CASE WHEN o.id IS NULL THEN NULL ELSE jsonb_build_object('id', o.id, 'state', o.state, 'open', o.state NOT IN ('rejected', 'completed', 'stopped', 'reconciled')) END);
END $$;

-- ---------- Orders and checkout ----------

CREATE FUNCTION public.pilot_order_start(p_token text, p_project_id uuid, p_key uuid, p_confirm boolean, p_offer_id text, p_offer_version integer, p_total_cents integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); p pilot_projects; b pilot_businesses; f pilot_offers; o pilot_orders; checks jsonb; cre jsonb; pub pilot_public_projects;
BEGIN
  IF p_key IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  -- A refresh or a double tap with the same key returns the first order.
  SELECT * INTO o FROM pilot_orders WHERE checkout_key = p_key;
  IF o.id IS NOT NULL THEN
    IF o.business_id <> biz THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
    RETURN jsonb_build_object('order_id', o.id, 'repeat', true);
  END IF;
  SELECT * INTO p FROM pilot_projects WHERE id = p_project_id AND business_id = biz;
  IF p.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  IF p_confirm IS DISTINCT FROM true THEN RAISE EXCEPTION 'confirmation_required' USING ERRCODE = 'P0001'; END IF;
  IF pilot_flag('fail_saves') THEN RAISE EXCEPTION 'pilot_save_failed' USING ERRCODE = 'P0001'; END IF;
  f := pilot_offer_assigned(biz);
  -- The price the buyer saw must be the price on the order.
  IF f.id IS DISTINCT FROM p_offer_id OR f.version IS DISTINCT FROM p_offer_version OR f.total_cents IS DISTINCT FROM p_total_cents THEN RAISE EXCEPTION 'offer_changed' USING ERRCODE = 'P0001'; END IF;
  checks := pilot_promo_checks(p.id, biz, NULL);
  IF NOT pilot_checks_ok(checks) THEN RAISE EXCEPTION 'not_eligible' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO b FROM pilot_businesses WHERE id = biz;
  SELECT * INTO pub FROM pilot_public_projects WHERE project_id = p.id;
  cre := pilot_creative_for(p.id);
  INSERT INTO pilot_orders (business_id, project_id, version_id, offer_id, offer_version, total_cents, media_cents, fee_cents, currency, active_days, area_label, metro, sponsor_name, destination, creative, permission_snapshot, state, checkout_key)
    VALUES (biz, p.id, pub.version_id, f.id, f.version, f.total_cents, f.media_cents, f.fee_cents, f.currency, f.active_days, f.area_label, f.metro, b.name, '/pilot/work/' || p.slug || '?src=sponsored', cre,
      (SELECT jsonb_agg(jsonb_build_object('permission_id', pe.id, 'asset_id', pe.asset_id, 'scope', pe.scope, 'location_label', pe.location_label, 'granted_at', pe.granted_at) ORDER BY pe.granted_at, pe.id)
        FROM pilot_permissions pe WHERE pe.version_id = pub.version_id AND pe.scope = 'paid_promotion' AND pe.withdrawn_at IS NULL), 'draft', p_key)
    RETURNING * INTO o;
  INSERT INTO pilot_order_events (order_id, from_state, to_state, kind, actor, note) VALUES (o.id, NULL, 'draft', 'created', 'owner', 'offer ' || f.id || ' v' || f.version);
  PERFORM pilot_order_move(o.id, 'eligible', 'checks_passed', 'system', NULL);
  PERFORM pilot_reserve(o.id, f.media_cents);
  INSERT INTO pilot_payments (order_id, attempt_key, amount_cents, currency, status) VALUES (o.id, p_key, f.total_cents, f.currency, 'pending');
  PERFORM pilot_order_move(o.id, 'payment_pending', 'checkout_started', 'owner', NULL);
  RETURN jsonb_build_object('order_id', o.id, 'repeat', false);
EXCEPTION WHEN unique_violation THEN
  SELECT * INTO o FROM pilot_orders WHERE checkout_key = p_key;
  IF o.id IS NOT NULL THEN RETURN jsonb_build_object('order_id', o.id, 'repeat', true); END IF;
  RAISE EXCEPTION 'order_exists' USING ERRCODE = 'P0001';
END $$;

-- Applies one processor event. A redelivered event changes nothing.
CREATE FUNCTION public.pilot_payment_event_deliver(p_event_id text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e pilot_payment_events; pay pilot_payments; r pilot_refunds; o pilot_orders;
BEGIN
  SELECT * INTO e FROM pilot_payment_events WHERE event_id = p_event_id FOR UPDATE;
  IF e.event_id IS NULL THEN RETURN 'unknown_event'; END IF;
  UPDATE pilot_payment_events SET deliveries = deliveries + 1, delivered_at = coalesce(delivered_at, now()) WHERE event_id = p_event_id;
  IF e.applied_at IS NOT NULL THEN RETURN 'duplicate_ignored'; END IF;
  IF e.type = 'refund.settled' THEN
    SELECT * INTO r FROM pilot_refunds WHERE id = e.refund_id FOR UPDATE;
    IF r.id IS NULL OR r.status <> 'submitted' OR r.amount_cents <> e.amount_cents THEN RETURN 'rejected'; END IF;
    UPDATE pilot_refunds SET status = 'settled', settled_at = now() WHERE id = r.id;
    INSERT INTO pilot_order_events (order_id, from_state, to_state, kind, actor, note) SELECT r.order_id, state, state, 'refund_settled', 'processor_sim', r.amount_cents::text FROM pilot_orders WHERE id = r.order_id;
  ELSE
    SELECT * INTO pay FROM pilot_payments WHERE id = e.payment_id FOR UPDATE;
    -- Checked against our own record, not against anything the browser said.
    IF pay.id IS NULL OR pay.status <> 'pending' OR pay.amount_cents <> e.amount_cents THEN RETURN 'rejected'; END IF;
    SELECT * INTO o FROM pilot_orders WHERE id = pay.order_id FOR UPDATE;
    IF o.state <> 'payment_pending' THEN RETURN 'rejected'; END IF;
    IF e.type = 'payment.succeeded' THEN
      UPDATE pilot_payments SET status = 'succeeded', processor_fee_cents = e.fee_cents, confirmed_at = now() WHERE id = pay.id;
      UPDATE pilot_orders SET paid_at = now() WHERE id = o.id;
      PERFORM pilot_order_move(o.id, 'paid', 'payment_confirmed', 'processor_sim', e.event_id);
    ELSE
      UPDATE pilot_payments SET status = 'failed', confirmed_at = now() WHERE id = pay.id;
      PERFORM pilot_release(o.id, 0);
      PERFORM pilot_order_move(o.id, 'eligible', 'payment_failed', 'processor_sim', e.event_id);
    END IF;
  END IF;
  UPDATE pilot_payment_events SET applied_at = now() WHERE event_id = p_event_id;
  RETURN 'applied';
END $$;

-- The buyer's one explicit confirmation. The simulated processor charges at most once per attempt.
CREATE FUNCTION public.pilot_checkout_pay(p_token text, p_order_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); o pilot_orders; pay pilot_payments; ev text; outcome text;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE id = p_order_id AND business_id = biz FOR UPDATE;
  IF o.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO pay FROM pilot_payments WHERE order_id = o.id AND status = 'pending';
  IF pay.id IS NULL THEN
    IF EXISTS (SELECT 1 FROM pilot_payments WHERE order_id = o.id AND status = 'succeeded') THEN RETURN jsonb_build_object('result', 'already_paid'); END IF;
    RAISE EXCEPTION 'no_pending_payment' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM pilot_sim_charges WHERE payment_id = pay.id) THEN RETURN jsonb_build_object('result', 'already_submitted'); END IF;
  outcome := CASE WHEN pilot_flag('pay_fail') THEN 'failed' ELSE 'succeeded' END;
  INSERT INTO pilot_sim_charges (payment_id, outcome, amount_cents, fee_cents) VALUES (pay.id, outcome, pay.amount_cents, CASE WHEN outcome = 'succeeded' THEN round(pay.amount_cents * 0.029)::integer + 30 ELSE 0 END);
  ev := 'evt_' || replace(gen_random_uuid()::text, '-', '');
  INSERT INTO pilot_payment_events (event_id, payment_id, type, amount_cents, fee_cents)
    SELECT ev, pay.id, 'payment.' || outcome, c.amount_cents, c.fee_cents FROM pilot_sim_charges c WHERE c.payment_id = pay.id;
  IF NOT pilot_flag('webhook_hold') THEN PERFORM pilot_payment_event_deliver(ev); END IF;
  RETURN jsonb_build_object('result', 'submitted');
END $$;

CREATE FUNCTION public.pilot_order_retry(p_token text, p_order_id uuid, p_key uuid, p_confirm boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); o pilot_orders; checks jsonb;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE id = p_order_id AND business_id = biz FOR UPDATE;
  IF o.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  IF EXISTS (SELECT 1 FROM pilot_payments WHERE attempt_key = p_key AND order_id = o.id) THEN RETURN jsonb_build_object('order_id', o.id, 'repeat', true); END IF;
  IF p_confirm IS DISTINCT FROM true OR p_key IS NULL THEN RAISE EXCEPTION 'confirmation_required' USING ERRCODE = 'P0001'; END IF;
  IF o.state <> 'eligible' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
  checks := pilot_promo_checks(o.project_id, biz, o.id);
  IF NOT pilot_checks_ok(checks) OR (SELECT version_id FROM pilot_public_projects WHERE project_id = o.project_id) IS DISTINCT FROM o.version_id THEN RAISE EXCEPTION 'not_eligible' USING ERRCODE = 'P0001'; END IF;
  PERFORM pilot_reserve(o.id, o.media_cents);
  INSERT INTO pilot_payments (order_id, attempt_key, amount_cents, currency, status) VALUES (o.id, p_key, o.total_cents, o.currency, 'pending');
  PERFORM pilot_order_move(o.id, 'payment_pending', 'checkout_retried', 'owner', NULL);
  RETURN jsonb_build_object('order_id', o.id, 'repeat', false);
END $$;

-- ---------- Refund ledger. Nothing here moves money. ----------

CREATE FUNCTION public.pilot_refund_due(p_order uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders; c pilot_campaigns; paid integer; prior integer; media integer := 0; fee integer := 0; amt integer; k text; total_secs integer; rid uuid;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE id = p_order FOR UPDATE;
  IF o.state NOT IN ('rejected', 'stopped', 'completed') THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
  SELECT coalesce(sum(amount_cents), 0) INTO paid FROM pilot_payments WHERE order_id = o.id AND status = 'succeeded';
  SELECT coalesce(sum(amount_cents), 0) INTO prior FROM pilot_refunds WHERE order_id = o.id;
  SELECT * INTO c FROM pilot_campaigns WHERE order_id = o.id;
  IF c.order_id IS NULL OR o.state = 'rejected' THEN
    k := CASE WHEN o.state = 'rejected' THEN 'full_rejection' ELSE 'full_non_launch' END;
    media := o.media_cents; fee := o.fee_cents;
  ELSE
    -- Unknown or stale spend blocks the calculation rather than guessing.
    IF c.spend_confirmed_at IS NULL OR c.spend_confirmed_at < o.ended_at THEN RAISE EXCEPTION 'spend_unconfirmed' USING ERRCODE = 'P0001'; END IF;
    total_secs := o.active_days * 86400;
    media := greatest(o.media_cents - c.spend_cents, 0);
    IF o.state = 'completed' THEN k := 'unused_media'; fee := 0;
    ELSE k := 'partial_delivery'; fee := floor(o.fee_cents::numeric * (total_secs - least(o.active_seconds, total_secs)) / total_secs)::integer; END IF;
  END IF;
  amt := least(media + fee, paid - prior);
  IF amt <= 0 THEN RETURN NULL; END IF;
  INSERT INTO pilot_refunds (order_id, kind, amount_cents, media_part_cents, fee_part_cents, status, basis)
    VALUES (o.id, k, amt, media, fee, 'due', jsonb_build_object('paid_cents', paid, 'prior_refunds_cents', prior, 'confirmed_spend_cents', c.spend_cents, 'active_seconds', o.active_seconds, 'active_seconds_bought', o.active_days * 86400))
    RETURNING id INTO rid;
  INSERT INTO pilot_order_events (order_id, from_state, to_state, kind, actor, note) VALUES (o.id, o.state, o.state, 'refund_due', 'system', k || ' ' || amt);
  RETURN rid;
END $$;

-- ---------- Pause, stop and permission loss ----------

-- Asks the provider. The order only changes to paused or stopped when the provider confirms.
CREATE FUNCTION public.pilot_order_ask(p_order uuid, p_action text, p_reason text, p_actor text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE id = p_order FOR UPDATE;
  IF o.state = 'pause_requested' THEN
    IF p_action = 'stop' AND o.pending_action = 'pause' THEN
      UPDATE pilot_orders SET pending_action = 'stop', stop_reason = p_reason WHERE id = o.id;
      PERFORM pilot_call(o.id, 'stop', 'requested', false);
      INSERT INTO pilot_order_events (order_id, from_state, to_state, kind, actor, note) VALUES (o.id, o.state, o.state, 'stop_requested', p_actor, p_reason);
    END IF;
    RETURN 'pending';
  END IF;
  IF p_action = 'pause' AND o.state <> 'delivering' THEN RETURN 'not_applicable'; END IF;
  IF p_action = 'stop' AND o.state NOT IN ('in_review', 'scheduled', 'delivering', 'paused') THEN RETURN 'not_applicable'; END IF;
  UPDATE pilot_orders SET pending_action = p_action, stop_reason = CASE WHEN p_action = 'stop' THEN p_reason ELSE stop_reason END WHERE id = o.id;
  PERFORM pilot_order_move(o.id, 'pause_requested', p_action || '_requested', p_actor, p_reason);
  UPDATE pilot_orders SET pending_action = p_action WHERE id = o.id;
  PERFORM pilot_call(o.id, p_action, 'requested', false);
  RETURN 'requested';
END $$;

CREATE FUNCTION public.pilot_alert(p_order uuid, p_kind text, p_note text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO pilot_alerts (order_id, kind, note) VALUES (p_order, p_kind, p_note) ON CONFLICT DO NOTHING
$$;

-- Called whenever a project's public state is rebuilt.
CREATE FUNCTION public.pilot_order_rights_check(p_project uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders; pub pilot_public_projects; pay pilot_payments;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE project_id = p_project AND state NOT IN ('rejected', 'completed', 'stopped', 'reconciled', 'awaiting_rights') FOR UPDATE;
  IF o.id IS NULL THEN RETURN; END IF;
  SELECT * INTO pub FROM pilot_public_projects WHERE project_id = p_project;
  IF pub.project_id IS NOT NULL AND pub.paid_ok AND pub.version_id = o.version_id THEN RETURN; END IF;
  IF o.state IN ('draft', 'eligible') THEN
    PERFORM pilot_order_move(o.id, 'awaiting_rights', 'permission_lost', 'system', NULL);
  ELSIF o.state = 'payment_pending' THEN
    SELECT * INTO pay FROM pilot_payments WHERE order_id = o.id AND status = 'pending';
    -- If the processor was already asked, wait for its answer; the launch check stops it later.
    IF pay.id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pilot_sim_charges WHERE payment_id = pay.id) THEN
      UPDATE pilot_payments SET status = 'failed', confirmed_at = now() WHERE id = pay.id;
      PERFORM pilot_release(o.id, 0);
      PERFORM pilot_order_move(o.id, 'awaiting_rights', 'permission_lost', 'system', 'payment attempt cancelled before any charge');
    END IF;
  ELSIF o.state = 'paid' THEN
    UPDATE pilot_orders SET stop_reason = 'permission_lost' WHERE id = o.id;
    PERFORM pilot_order_move(o.id, 'stopped', 'permission_lost', 'system', 'before launch');
    PERFORM pilot_release(o.id, 0);
    PERFORM pilot_refund_due(o.id);
    PERFORM pilot_alert(o.id, 'permission_lost', 'before launch');
  ELSE
    PERFORM pilot_order_ask(o.id, 'stop', 'permission_lost', 'system');
    PERFORM pilot_alert(o.id, 'permission_lost', 'during ' || o.state);
  END IF;
END $$;

-- ---------- Monitoring ----------

-- Reads the provider's figures. Unknown or stale figures pause delivery instead of being trusted.
CREATE FUNCTION public.pilot_campaign_poll(p_order uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders; c pilot_campaigns; s pilot_sim_campaigns; fresh boolean; live integer;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE id = p_order FOR UPDATE;
  SELECT * INTO c FROM pilot_campaigns WHERE order_id = p_order;
  IF c.order_id IS NULL THEN RETURN 'no_campaign'; END IF;
  SELECT * INTO s FROM pilot_sim_campaigns WHERE provider_ref = c.provider_ref;
  fresh := s.reported_at IS NOT NULL AND s.reported_at > now() - interval '6 hours';
  PERFORM pilot_call(o.id, 'fetch_spend', CASE WHEN fresh THEN 'ok' WHEN s.reported_at IS NULL THEN 'unknown' ELSE 'stale' END, fresh);
  IF NOT fresh THEN
    IF o.state = 'delivering' THEN
      PERFORM pilot_alert(o.id, 'stale_spend', CASE WHEN s.reported_at IS NULL THEN 'no figure from the provider' ELSE 'last figure is older than 6 hours' END);
      PERFORM pilot_order_ask(o.id, 'pause', 'stale_spend', 'system');
    END IF;
    RETURN 'stale';
  END IF;
  UPDATE pilot_campaigns SET spend_cents = s.spend_cents, spend_confirmed_at = now() WHERE order_id = o.id;
  IF o.state <> 'delivering' THEN RETURN 'recorded'; END IF;
  live := pilot_order_live_seconds(o.id);
  IF s.spend_cents > o.media_cents THEN
    PERFORM pilot_alert(o.id, 'spend_over_limit', s.spend_cents::text);
    PERFORM pilot_order_ask(o.id, 'stop', 'spend_over_limit', 'system');
    RETURN 'over_limit';
  ELSIF live >= o.active_days * 86400 THEN
    PERFORM pilot_order_ask(o.id, 'stop', 'expired', 'system');
    RETURN 'expired';
  ELSIF s.spend_cents * 4 >= o.media_cents AND c.landing_visits = 0 THEN
    -- A flag for a person to look at. It is not a refund and not a lead.
    PERFORM pilot_alert(o.id, 'zero_visits', 'no landing visits after ' || s.spend_cents || ' cents');
    PERFORM pilot_order_ask(o.id, 'pause', 'zero_visits', 'system');
    RETURN 'flagged';
  ELSIF s.spend_cents = 0 AND live >= 172800 THEN
    PERFORM pilot_alert(o.id, 'no_delivery', 'no spend after two active days');
    PERFORM pilot_order_ask(o.id, 'pause', 'no_delivery', 'system');
    RETURN 'flagged';
  END IF;
  RETURN 'ok';
END $$;

-- A sponsored visit to the destination. Counts only; nothing about the visitor is stored.
CREATE FUNCTION public.pilot_sponsored_visit(p_slug text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_guard();
  UPDATE pilot_campaigns c SET landing_visits = landing_visits + 1 FROM pilot_orders o JOIN pilot_public_projects pp ON pp.project_id = o.project_id
    WHERE c.order_id = o.id AND pp.slug = p_slug AND pp.paid_ok AND o.state IN ('delivering', 'pause_requested');
END $$;

-- ---------- Owner views and requests ----------

CREATE FUNCTION public.pilot_order_json(p_order uuid, p_internal boolean) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('id', o.id, 'project_id', o.project_id, 'state', o.state, 'pending_action', o.pending_action, 'stop_reason', o.stop_reason,
    'offer_id', o.offer_id, 'offer_version', o.offer_version, 'total_cents', o.total_cents, 'media_cents', o.media_cents, 'fee_cents', o.fee_cents, 'currency', o.currency,
    'active_days', o.active_days, 'area_label', o.area_label, 'sponsor', o.sponsor_name, 'destination', o.destination, 'creative', o.creative,
    'permissions', o.permission_snapshot, 'created_at', o.created_at, 'paid_at', o.paid_at, 'launched_at', o.launched_at, 'ended_at', o.ended_at,
    'active_seconds', pilot_order_live_seconds(o.id), 'reconciliation', o.reconciliation,
    'payment', (SELECT jsonb_build_object('status', CASE WHEN p.status = 'pending' AND EXISTS (SELECT 1 FROM pilot_sim_charges sc WHERE sc.payment_id = p.id) THEN 'processing' ELSE p.status END, 'amount_cents', p.amount_cents,
        'attempts', (SELECT count(*) FROM pilot_payments x WHERE x.order_id = o.id), 'charges', (SELECT count(*) FROM pilot_sim_charges sc JOIN pilot_payments x ON x.id = sc.payment_id WHERE x.order_id = o.id AND sc.outcome = 'succeeded'))
      FROM pilot_payments p WHERE p.order_id = o.id ORDER BY p.created_at DESC LIMIT 1),
    'campaign', (SELECT jsonb_build_object('spend_cents', c.spend_cents, 'spend_confirmed_at', c.spend_confirmed_at, 'landing_visits', c.landing_visits,
        'requests', (SELECT count(*) FROM pilot_requests r WHERE r.project_id = o.project_id AND r.source = 'sponsored' AND r.created_at >= o.launched_at AND r.status NOT IN ('duplicate', 'invalid')))
      FROM pilot_campaigns c WHERE c.order_id = o.id),
    'refunds', coalesce((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'amount_cents', r.amount_cents, 'media_part_cents', r.media_part_cents, 'fee_part_cents', r.fee_part_cents, 'status', r.status,
        'due_at', r.due_at, 'submitted_at', r.submitted_at, 'settled_at', r.settled_at) ORDER BY r.due_at) FROM pilot_refunds r WHERE r.order_id = o.id), '[]'::jsonb),
    'alerts', coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'status', a.status, 'note', CASE WHEN p_internal THEN a.note END, 'created_at', a.created_at) ORDER BY a.created_at) FROM pilot_alerts a WHERE a.order_id = o.id), '[]'::jsonb),
    'events', coalesce((SELECT jsonb_agg(jsonb_build_object('from', e.from_state, 'to', e.to_state, 'kind', e.kind, 'actor', e.actor, 'note', CASE WHEN p_internal THEN e.note END, 'at', e.at) ORDER BY e.id) FROM pilot_order_events e WHERE e.order_id = o.id), '[]'::jsonb),
    'calls', CASE WHEN p_internal THEN coalesce((SELECT jsonb_agg(jsonb_build_object('method', pc.method, 'result', pc.result, 'acknowledged', pc.acknowledged, 'at', pc.at) ORDER BY pc.id) FROM pilot_provider_calls pc WHERE pc.order_id = o.id), '[]'::jsonb) END)
  FROM pilot_orders o WHERE o.id = p_order
$$;

CREATE FUNCTION public.pilot_order_view(p_token text, p_order_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pilot_orders WHERE id = p_order_id AND business_id = biz) THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  RETURN pilot_order_json(p_order_id, false);
END $$;

CREATE FUNCTION public.pilot_my_orders(p_token text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token);
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', o.id, 'project_id', o.project_id, 'state', o.state, 'total_cents', o.total_cents, 'created_at', o.created_at) ORDER BY o.created_at DESC) FROM pilot_orders o WHERE o.business_id = biz), '[]'::jsonb);
END $$;

CREATE FUNCTION public.pilot_order_request(p_token text, p_order_id uuid, p_action text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); o pilot_orders; res text;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE id = p_order_id AND business_id = biz FOR UPDATE;
  IF o.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  IF p_action = 'cancel' THEN
    -- Only before any payment exists.
    IF o.state NOT IN ('eligible', 'awaiting_rights') THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_orders SET stop_reason = 'cancelled_by_owner' WHERE id = o.id;
    PERFORM pilot_order_move(o.id, 'stopped', 'cancelled', 'owner', NULL);
    PERFORM pilot_release(o.id, 0);
    RETURN jsonb_build_object('result', 'cancelled');
  ELSIF p_action IN ('pause', 'stop') THEN
    IF p_action = 'stop' AND o.state = 'paid' THEN
      UPDATE pilot_orders SET stop_reason = 'stopped_by_owner' WHERE id = o.id;
      PERFORM pilot_order_move(o.id, 'stopped', 'stopped_before_launch', 'owner', NULL);
      PERFORM pilot_release(o.id, 0);
      PERFORM pilot_refund_due(o.id);
      RETURN jsonb_build_object('result', 'stopped');
    END IF;
    res := pilot_order_ask(o.id, p_action, p_action || 'ped_by_owner', 'owner');
    IF res = 'not_applicable' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    RETURN jsonb_build_object('result', res);
  END IF;
  RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001';
END $$;

-- ---------- Operator queue ----------

CREATE FUNCTION public.pilot_ops_state(p_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_operator(p_token);
  RETURN jsonb_build_object(
    'account', (SELECT jsonb_build_object('eligible', eligible, 'aggregate_limit_cents', aggregate_limit_cents, 'reserved_cents', reserved_cents, 'spent_cents', spent_cents, 'global_stop', global_stop) FROM pilot_ad_account WHERE id = 1),
    'provider', pilot_sim_check_eligibility(),
    'orders', coalesce((SELECT jsonb_agg(pilot_order_json(o.id, true) || jsonb_build_object('business', b.name, 'business_id', b.id, 'identity_status', b.identity_status, 'attribution', b.partner_attribution,
        'checks', pilot_promo_checks(o.project_id, o.business_id, o.id),
        'business_days_since_paid', CASE WHEN o.paid_at IS NOT NULL THEN pilot_business_days(o.paid_at, now()) END) ORDER BY o.created_at DESC)
      FROM pilot_orders o JOIN pilot_businesses b ON b.id = o.business_id), '[]'::jsonb),
    'attribution_queue', coalesce((SELECT jsonb_agg(jsonb_build_object('business_id', b.id, 'business', b.name) ORDER BY b.created_at) FROM pilot_businesses b WHERE b.partner_attribution = 'unresolved'), '[]'::jsonb));
END $$;

CREATE FUNCTION public.pilot_ops_act(p_token text, p_action text, p_id uuid, p_value text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders; c pilot_campaigns; r pilot_refunds; a pilot_alerts; pub pilot_public_projects; checks jsonb; res text := 'ok'; ref text; ev text; x record;
BEGIN
  PERFORM pilot_operator(p_token);
  IF p_action IN ('launch', 'pause', 'stop', 'resume', 'poll', 'non_launch_check', 'refund_compute', 'reconcile') THEN
    SELECT * INTO o FROM pilot_orders WHERE id = p_id FOR UPDATE;
    IF o.id IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO c FROM pilot_campaigns WHERE order_id = o.id;
  END IF;
  CASE p_action
  WHEN 'launch' THEN
    -- A second launch attempt for the same order does nothing.
    IF c.order_id IS NOT NULL THEN RETURN jsonb_build_object('result', 'duplicate_ignored'); END IF;
    IF o.state <> 'paid' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    checks := pilot_promo_checks(o.project_id, o.business_id, o.id);
    SELECT * INTO pub FROM pilot_public_projects WHERE project_id = o.project_id;
    IF NOT pilot_checks_ok(checks) OR pub.version_id IS DISTINCT FROM o.version_id OR pilot_creative_for(o.project_id) IS DISTINCT FROM o.creative THEN RAISE EXCEPTION 'not_eligible' USING ERRCODE = 'P0001'; END IF;
    IF o.reserved_cents <> o.media_cents THEN RAISE EXCEPTION 'budget_unavailable' USING ERRCODE = 'P0001'; END IF;
    ref := pilot_sim_launch(o.id);
    INSERT INTO pilot_campaigns (order_id, provider_ref) VALUES (o.id, ref);
    UPDATE pilot_orders SET launched_at = now() WHERE id = o.id;
    PERFORM pilot_call(o.id, 'launch', 'submitted', true);
    PERFORM pilot_order_move(o.id, 'in_review', 'launch_submitted', 'operator', ref);
  WHEN 'pause' THEN
    res := pilot_order_ask(o.id, 'pause', 'paused_by_operator', 'operator');
    IF res = 'not_applicable' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
  WHEN 'stop' THEN
    IF o.state = 'paid' THEN
      UPDATE pilot_orders SET stop_reason = coalesce(nullif(p_value, ''), 'stopped_by_operator') WHERE id = o.id;
      PERFORM pilot_order_move(o.id, 'stopped', 'stopped_before_launch', 'operator', p_value);
      PERFORM pilot_release(o.id, 0);
      PERFORM pilot_refund_due(o.id);
    ELSE
      res := pilot_order_ask(o.id, 'stop', 'stopped_by_operator', 'operator');
      IF res = 'not_applicable' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    END IF;
  WHEN 'non_launch_check' THEN
    IF o.state <> 'paid' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    IF pilot_business_days(o.paid_at, now()) < 5 THEN RETURN jsonb_build_object('result', 'not_due'); END IF;
    UPDATE pilot_orders SET stop_reason = 'not_launched_in_5_business_days' WHERE id = o.id;
    PERFORM pilot_order_move(o.id, 'stopped', 'non_launch', 'operator', NULL);
    PERFORM pilot_release(o.id, 0);
    PERFORM pilot_refund_due(o.id);
  WHEN 'resume' THEN
    IF o.state <> 'paused' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO pub FROM pilot_public_projects WHERE project_id = o.project_id;
    IF pub.project_id IS NULL OR NOT pub.paid_ok OR pub.version_id <> o.version_id THEN RAISE EXCEPTION 'paid_permission_required' USING ERRCODE = 'P0001'; END IF;
    IF EXISTS (SELECT 1 FROM pilot_alerts WHERE order_id = o.id AND status = 'open') THEN RAISE EXCEPTION 'alerts_open' USING ERRCODE = 'P0001'; END IF;
    IF pilot_sim_check_eligibility() <> 'ok' OR (SELECT global_stop FROM pilot_ad_account WHERE id = 1) THEN RAISE EXCEPTION 'not_eligible' USING ERRCODE = 'P0001'; END IF;
    IF c.spend_confirmed_at IS NULL OR c.spend_confirmed_at < now() - interval '6 hours' THEN RAISE EXCEPTION 'spend_unconfirmed' USING ERRCODE = 'P0001'; END IF;
    IF c.spend_cents >= o.media_cents OR o.active_seconds >= o.active_days * 86400 THEN RAISE EXCEPTION 'budget_unavailable' USING ERRCODE = 'P0001'; END IF;
    PERFORM pilot_sim_set(o.id, 'delivering');
    PERFORM pilot_call(o.id, 'resume', 'ok', true);
    PERFORM pilot_order_move(o.id, 'delivering', 'resumed', 'operator', NULL);
  WHEN 'poll' THEN
    res := pilot_campaign_poll(o.id);
  WHEN 'refund_compute' THEN
    IF EXISTS (SELECT 1 FROM pilot_refunds WHERE order_id = o.id AND status <> 'settled') THEN RETURN jsonb_build_object('result', 'already_open'); END IF;
    res := CASE WHEN pilot_refund_due(o.id) IS NULL THEN 'nothing_due' ELSE 'due' END;
  WHEN 'refund_submit' THEN
    SELECT * INTO r FROM pilot_refunds WHERE id = p_id FOR UPDATE;
    IF r.id IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    IF r.status <> 'due' THEN RETURN jsonb_build_object('result', 'duplicate_ignored'); END IF;
    UPDATE pilot_refunds SET status = 'submitted', submitted_at = now() WHERE id = r.id;
    ev := 'evt_' || replace(gen_random_uuid()::text, '-', '');
    -- The simulated processor will confirm later. Until that event arrives the refund is not settled.
    INSERT INTO pilot_payment_events (event_id, refund_id, type, amount_cents) VALUES (ev, r.id, 'refund.settled', r.amount_cents);
    INSERT INTO pilot_order_events (order_id, from_state, to_state, kind, actor, note) SELECT r.order_id, state, state, 'refund_submitted', 'operator', r.amount_cents::text FROM pilot_orders WHERE id = r.order_id;
  WHEN 'reconcile' THEN
    IF o.state NOT IN ('rejected', 'stopped', 'completed') THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    IF EXISTS (SELECT 1 FROM pilot_refunds WHERE order_id = o.id AND status <> 'settled') THEN RAISE EXCEPTION 'refund_open' USING ERRCODE = 'P0001'; END IF;
    IF EXISTS (SELECT 1 FROM pilot_payments WHERE order_id = o.id AND status = 'succeeded') AND pilot_refund_due(o.id) IS NOT NULL THEN RAISE EXCEPTION 'refund_open' USING ERRCODE = 'P0001'; END IF;
    PERFORM pilot_release(o.id, coalesce(c.spend_cents, 0));
    UPDATE pilot_orders SET reconciliation = (SELECT jsonb_build_object(
        'paid_cents', coalesce((SELECT sum(amount_cents) FROM pilot_payments WHERE order_id = o.id AND status = 'succeeded'), 0),
        'processor_fee_cents', coalesce((SELECT sum(processor_fee_cents) FROM pilot_payments WHERE order_id = o.id AND status = 'succeeded'), 0),
        'confirmed_spend_cents', coalesce(c.spend_cents, 0),
        'refunds_settled_cents', coalesce((SELECT sum(amount_cents) FROM pilot_refunds WHERE order_id = o.id AND status = 'settled'), 0),
        'active_seconds', o.active_seconds, 'successful_charges', (SELECT count(*) FROM pilot_payments WHERE order_id = o.id AND status = 'succeeded'), 'reconciled_at', now())) WHERE id = o.id;
    PERFORM pilot_order_move(o.id, 'reconciled', 'reconciled', 'operator', NULL);
  WHEN 'alert_confirm', 'alert_dismiss' THEN
    UPDATE pilot_alerts SET status = CASE WHEN p_action = 'alert_confirm' THEN 'confirmed' ELSE 'dismissed' END, resolved_at = now() WHERE id = p_id AND status = 'open' RETURNING * INTO a;
    IF a.id IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    INSERT INTO pilot_order_events (order_id, from_state, to_state, kind, actor, note) SELECT a.order_id, state, state, p_action, 'operator', a.kind FROM pilot_orders WHERE id = a.order_id;
  WHEN 'attribution_clear' THEN
    UPDATE pilot_businesses SET partner_attribution = 'cleared' WHERE id = p_id AND partner_attribution = 'unresolved';
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  WHEN 'global_stop' THEN
    IF p_value NOT IN ('on', 'off') OR p_value IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_ad_account SET global_stop = (p_value = 'on'), updated_at = now() WHERE id = 1;
    IF p_value = 'on' THEN
      FOR x IN SELECT id FROM pilot_orders WHERE state IN ('in_review', 'scheduled', 'delivering', 'paused', 'pause_requested') LOOP
        PERFORM pilot_order_ask(x.id, 'stop', 'emergency_stop', 'operator');
      END LOOP;
    END IF;
  ELSE RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001';
  END CASE;
  RETURN jsonb_build_object('result', res);
END $$;

-- ---------- Tester stand-ins for the processor, the provider and the clock ----------

CREATE FUNCTION public.pilot_sim_act(p_token text, p_action text, p_id uuid, p_value text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o pilot_orders; c pilot_campaigns; r pilot_refunds; res text := 'ok'; ev text; n integer;
BEGIN
  PERFORM pilot_tester(p_token);
  IF p_action IN ('deliver_webhooks', 'redeliver_webhook', 'review_approve', 'review_reject', 'start_delivery', 'report', 'advance', 'ack', 'age_paid') THEN
    SELECT * INTO o FROM pilot_orders WHERE id = p_id FOR UPDATE;
    IF o.id IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO c FROM pilot_campaigns WHERE order_id = o.id;
  END IF;
  CASE p_action
  WHEN 'flag' THEN
    IF p_value NOT IN ('pay_fail:on', 'pay_fail:off', 'webhook_hold:on', 'webhook_hold:off', 'targeting_unsupported:on', 'targeting_unsupported:off', 'eligibility_unknown:on', 'eligibility_unknown:off', 'provider_fail:on', 'provider_fail:off') OR p_value IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    INSERT INTO pilot_settings (key, value) VALUES (split_part(p_value, ':', 1), to_jsonb(split_part(p_value, ':', 2) = 'on')) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now();
  WHEN 'deliver_webhooks' THEN
    FOR ev IN SELECT e.event_id FROM pilot_payment_events e JOIN pilot_payments p ON p.id = e.payment_id WHERE p.order_id = o.id AND e.applied_at IS NULL ORDER BY e.created_at LOOP
      res := pilot_payment_event_deliver(ev);
    END LOOP;
  WHEN 'redeliver_webhook' THEN
    SELECT e.event_id INTO ev FROM pilot_payment_events e JOIN pilot_payments p ON p.id = e.payment_id WHERE p.order_id = o.id ORDER BY e.created_at DESC LIMIT 1;
    IF ev IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    res := pilot_payment_event_deliver(ev);
  WHEN 'review_approve' THEN
    IF o.state <> 'in_review' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    PERFORM pilot_sim_set(o.id, 'scheduled');
    PERFORM pilot_call(o.id, 'review', 'approved', true);
    PERFORM pilot_order_move(o.id, 'scheduled', 'provider_approved', 'provider_sim', NULL);
  WHEN 'review_reject' THEN
    IF o.state <> 'in_review' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    PERFORM pilot_sim_set(o.id, 'rejected');
    PERFORM pilot_call(o.id, 'review', 'rejected', true);
    PERFORM pilot_order_move(o.id, 'rejected', 'provider_rejected', 'provider_sim', NULL);
    PERFORM pilot_release(o.id, 0);
    PERFORM pilot_refund_due(o.id);
  WHEN 'start_delivery' THEN
    IF o.state <> 'scheduled' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    IF (SELECT global_stop FROM pilot_ad_account WHERE id = 1) THEN RAISE EXCEPTION 'not_eligible' USING ERRCODE = 'P0001'; END IF;
    PERFORM pilot_sim_set(o.id, 'delivering');
    PERFORM pilot_call(o.id, 'delivery_started', 'ok', true);
    PERFORM pilot_order_move(o.id, 'delivering', 'delivery_started', 'provider_sim', NULL);
  WHEN 'report' THEN
    -- "<cents>:fresh", "<cents>:stale" or "<cents>:unknown"
    IF c.order_id IS NULL OR p_value !~ '^\d{1,7}:(fresh|stale|unknown)$' THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_sim_campaigns SET spend_cents = split_part(p_value, ':', 1)::integer,
      reported_at = CASE split_part(p_value, ':', 2) WHEN 'fresh' THEN now() WHEN 'stale' THEN now() - interval '1 day' ELSE NULL END, updated_at = now() WHERE provider_ref = c.provider_ref;
    res := pilot_campaign_poll(o.id);
  WHEN 'advance' THEN
    -- Moves the simulated clock for an order that is delivering.
    IF p_value !~ '^\d{1,3}$' THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    IF o.active_since IS NULL THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_orders SET active_seconds = active_seconds + p_value::integer * 3600 WHERE id = o.id;
    INSERT INTO pilot_order_events (order_id, from_state, to_state, kind, actor, note) VALUES (o.id, o.state, o.state, 'clock_advanced', 'tester', p_value || 'h');
  WHEN 'ack' THEN
    IF o.state <> 'pause_requested' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    IF pilot_flag('provider_fail') THEN
      PERFORM pilot_call(o.id, o.pending_action, 'failed', false);
      SELECT count(*) INTO n FROM pilot_provider_calls WHERE order_id = o.id AND method = o.pending_action AND result = 'failed';
      UPDATE pilot_takedowns SET provider_status = CASE WHEN n >= 3 THEN 'escalated' ELSE 'failed' END, provider_attempts = provider_attempts + 1, escalated_at = CASE WHEN n >= 3 THEN now() END
        WHERE project_id = o.project_id AND provider_status IN ('requested', 'failed');
      RETURN jsonb_build_object('result', 'provider_failed');
    END IF;
    PERFORM pilot_call(o.id, o.pending_action, 'acknowledged', true);
    IF o.pending_action = 'pause' THEN
      PERFORM pilot_sim_set(o.id, 'paused');
      PERFORM pilot_order_move(o.id, 'paused', 'provider_acknowledged', 'provider_sim', NULL);
    ELSE
      PERFORM pilot_sim_set(o.id, 'stopped');
      PERFORM pilot_order_move(o.id, CASE WHEN o.stop_reason = 'expired' THEN 'completed' ELSE 'stopped' END, 'provider_acknowledged', 'provider_sim', o.stop_reason);
      UPDATE pilot_takedowns SET provider_status = 'acknowledged', provider_ack_at = now() WHERE project_id = o.project_id AND provider_status IN ('requested', 'failed', 'escalated');
    END IF;
  WHEN 'age_paid' THEN
    IF p_value !~ '^\d{1,2}$' OR o.paid_at IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_orders SET paid_at = paid_at - make_interval(days => p_value::integer) WHERE id = o.id;
  WHEN 'settle_refund' THEN
    SELECT e.event_id INTO ev FROM pilot_payment_events e WHERE e.refund_id = p_id AND e.type = 'refund.settled';
    IF ev IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    res := pilot_payment_event_deliver(ev);
  WHEN 'assign_offer' THEN
    IF NOT EXISTS (SELECT 1 FROM pilot_businesses WHERE id = p_id) OR NOT EXISTS (SELECT 1 FROM pilot_offers WHERE id = p_value AND active) THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    INSERT INTO pilot_offer_assignments (business_id, offer_id, offer_version, assigned_by) SELECT p_id, f.id, max(f.version), 'tester' FROM pilot_offers f WHERE f.id = p_value AND f.active GROUP BY f.id
      ON CONFLICT (business_id) DO UPDATE SET offer_id = excluded.offer_id, offer_version = excluded.offer_version, assigned_by = 'tester', assigned_at = now();
  WHEN 'attribution' THEN
    IF p_value NOT IN ('unresolved', 'none') OR p_value IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_businesses SET partner_attribution = p_value WHERE id = p_id;
  WHEN 'account' THEN
    -- "eligible:on|off" or "limit:<cents>"
    IF p_value ~ '^eligible:(on|off)$' THEN UPDATE pilot_ad_account SET eligible = (p_value = 'eligible:on') WHERE id = 1;
    ELSIF p_value ~ '^limit:\d{1,8}$' THEN UPDATE pilot_ad_account SET aggregate_limit_cents = greatest(split_part(p_value, ':', 2)::integer, reserved_cents + spent_cents) WHERE id = 1;
    ELSE RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  WHEN 'reset_orders' THEN
    DELETE FROM pilot_orders WHERE state IS NOT NULL;
    DELETE FROM pilot_sim_campaigns WHERE provider_ref NOT IN (SELECT provider_ref FROM pilot_campaigns);
    DELETE FROM pilot_offer_assignments WHERE assigned_by = 'tester';
    UPDATE pilot_businesses SET partner_attribution = 'none' WHERE partner_attribution <> 'none';
    UPDATE pilot_ad_account SET reserved_cents = 0, spent_cents = 0, global_stop = false, eligible = true WHERE id = 1;
    DELETE FROM pilot_settings WHERE key IN ('pay_fail', 'webhook_hold', 'targeting_unsupported', 'eligibility_unknown', 'provider_fail');
  ELSE RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001';
  END CASE;
  RETURN jsonb_build_object('result', res);
END $$;

-- The step 2 rebuild of the public row, unchanged, now followed by a check on any open order.
CREATE FUNCTION public.pilot_sync_public_core(p_project uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p pilot_projects; v pilot_project_versions; b pilot_businesses; ok boolean; paid boolean;
BEGIN
  SELECT * INTO p FROM pilot_projects WHERE id = p_project;
  SELECT * INTO b FROM pilot_businesses WHERE id = p.business_id;
  -- The newest version that holds an unwithdrawn free publication permission.
  SELECT ver.* INTO v FROM pilot_project_versions ver
    WHERE ver.project_id = p_project AND ver.screening = 'cleared_test' AND ver.attested_at IS NOT NULL
      AND EXISTS (SELECT 1 FROM pilot_permissions pe WHERE pe.version_id = ver.id AND pe.asset_id IS NULL AND pe.scope = 'free_publication' AND pe.withdrawn_at IS NULL)
      AND EXISTS (SELECT 1 FROM pilot_permissions pe JOIN pilot_assets a ON a.id = pe.asset_id WHERE pe.version_id = ver.id AND a.kind = 'after' AND pe.scope = 'free_publication' AND pe.withdrawn_at IS NULL)
    ORDER BY ver.version_no DESC LIMIT 1;
  ok := p.publish_free AND v.id IS NOT NULL AND b.identity_status = 'verified_test';
  DELETE FROM pilot_public_projects WHERE project_id = p_project;
  IF NOT ok THEN
    UPDATE pilot_projects SET status = CASE WHEN status = 'withdrawn' THEN 'withdrawn' ELSE 'private' END, updated_at = now() WHERE id = p_project;
    RETURN;
  END IF;
  paid := EXISTS (SELECT 1 FROM pilot_permissions pe WHERE pe.version_id = v.id AND pe.asset_id IS NULL AND pe.scope = 'paid_promotion' AND pe.withdrawn_at IS NULL)
      AND EXISTS (SELECT 1 FROM pilot_permissions pe JOIN pilot_assets a ON a.id = pe.asset_id WHERE pe.version_id = v.id AND a.kind = 'after' AND pe.scope = 'paid_promotion' AND pe.withdrawn_at IS NULL);
  INSERT INTO pilot_public_projects (project_id, version_id, business_id, slug, metro, trade, content, paid_ok)
  VALUES (p.id, v.id, p.business_id, p.slug, v.metro, v.trade, jsonb_build_object(
    'slug', p.slug, 'trade', v.trade, 'metro', v.metro,
    'area_label', (SELECT pe.location_label FROM pilot_permissions pe WHERE pe.version_id = v.id AND pe.asset_id IS NULL AND pe.scope = 'free_publication' AND pe.withdrawn_at IS NULL ORDER BY pe.granted_at DESC LIMIT 1),
    'project_type', v.project_type, 'problem', v.problem, 'work', v.work, 'kept', v.kept, 'duration_days', v.duration_days,
    'completed_month', v.completed_month, 'materials', v.materials,
    'business', jsonb_build_object('name', b.name, 'slug', b.slug, 'fixture', b.fixture, 'service_areas', to_jsonb(b.service_areas)),
    'assets', (SELECT jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'width', a.width, 'height', a.height) ORDER BY a.kind)
      FROM pilot_assets a WHERE a.version_id = v.id AND EXISTS (SELECT 1 FROM pilot_permissions pe WHERE pe.asset_id = a.id AND pe.scope = 'free_publication' AND pe.withdrawn_at IS NULL))), paid);
  INSERT INTO pilot_public_assets (asset_id, project_id, kind, derivative, width, height)
    SELECT a.id, p.id, a.kind, a.derivative, a.width, a.height FROM pilot_assets a
    WHERE a.version_id = v.id AND EXISTS (SELECT 1 FROM pilot_permissions pe WHERE pe.asset_id = a.id AND pe.scope = 'free_publication' AND pe.withdrawn_at IS NULL);
  UPDATE pilot_projects SET status = 'published', updated_at = now() WHERE id = p_project;
END $$;

CREATE OR REPLACE FUNCTION public.pilot_sync_public(p_project uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_sync_public_core(p_project);
  PERFORM pilot_order_rights_check(p_project);
END $$;

-- Step 2 withdrawal, with paid orders taken into account.
CREATE OR REPLACE FUNCTION public.pilot_do_withdraw(p_project uuid, p_scope text, p_by text, p_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pe record; promo pilot_promotions; t uuid; prov text := 'not_applicable'; had_public boolean; live_order boolean := false;
BEGIN
  FOR pe IN SELECT id FROM pilot_permissions WHERE project_id = p_project AND withdrawn_at IS NULL AND (p_scope = 'all' OR scope = 'paid_promotion') LOOP
    UPDATE pilot_permissions SET withdrawn_at = now(), withdrawn_by = p_by, withdrawn_reason = left(p_reason, 300) WHERE id = pe.id;
    INSERT INTO pilot_permission_events (permission_id, project_id, event, actor, note) VALUES (pe.id, p_project, 'withdrawn', p_by, left(p_reason, 300));
  END LOOP;
  had_public := EXISTS (SELECT 1 FROM pilot_public_projects WHERE project_id = p_project);
  IF p_scope = 'all' THEN
    UPDATE pilot_projects SET publish_free = false, status = 'withdrawn', updated_at = now() WHERE id = p_project;
    UPDATE pilot_links SET voided_at = now() WHERE project_id = p_project AND kind = 'review' AND used_at IS NULL AND voided_at IS NULL;
  END IF;
  PERFORM pilot_sync_public(p_project);
  SELECT * INTO promo FROM pilot_promotions WHERE project_id = p_project AND status IN ('simulated_active', 'stop_requested') ORDER BY started_at DESC LIMIT 1;
  IF promo.id IS NOT NULL THEN
    prov := CASE WHEN pilot_flag('provider_fail') THEN 'failed' ELSE 'requested' END;
    UPDATE pilot_promotions SET status = 'stop_requested' WHERE id = promo.id;
  END IF;
  -- A paid order with a live campaign: the stop was requested when the public row was rebuilt above. It is confirmed only by the provider.
  IF EXISTS (SELECT 1 FROM pilot_orders WHERE project_id = p_project AND state = 'pause_requested' AND pending_action = 'stop') THEN
    prov := 'requested'; live_order := true;
  END IF;
  INSERT INTO pilot_takedowns (project_id, scope, requested_by, reason, hidden_at, copies_invalidated_at, delivery_blocked_at, provider_status, provider_attempts, provider_requested_at)
    VALUES (p_project, p_scope, p_by, left(p_reason, 300), CASE WHEN p_scope = 'all' AND had_public THEN now() END, CASE WHEN p_scope = 'all' AND had_public THEN now() END, now(),
      prov, CASE WHEN promo.id IS NOT NULL OR live_order THEN 1 ELSE 0 END, CASE WHEN promo.id IS NOT NULL OR live_order THEN now() END) RETURNING id INTO t;
  RETURN t;
END $$;

CREATE OR REPLACE FUNCTION public.pilot_public_project(p_slug text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_guard();
  RETURN (SELECT pp.content || jsonb_build_object('paid_ok', pp.paid_ok,
      'sponsored_now', pp.paid_ok AND (EXISTS (SELECT 1 FROM pilot_promotions pr WHERE pr.project_id = pp.project_id AND pr.status = 'simulated_active' AND pr.ends_at > now())
        OR EXISTS (SELECT 1 FROM pilot_orders po WHERE po.project_id = pp.project_id AND po.state = 'delivering')))
    FROM pilot_public_projects pp WHERE pp.slug = p_slug);
END $$;

REVOKE ALL ON FUNCTION public.pilot_operator(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_operator(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_order_live_seconds(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_order_live_seconds(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_business_days(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_business_days(timestamptz, timestamptz) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_order_move(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_order_move(uuid, text, text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_release(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_release(uuid, integer) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_reserve(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_reserve(uuid, integer) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_offer_assigned(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_offer_assigned(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_offer_json(public.pilot_offers) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_offer_json(public.pilot_offers) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_creative_for(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_creative_for(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_sim_check_eligibility() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_sim_check_eligibility() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_sim_validate_creative(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_sim_validate_creative(jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_sim_launch(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_sim_launch(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_sim_set(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_sim_set(uuid, text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_call(uuid, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_call(uuid, text, text, boolean) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_promo_checks(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_promo_checks(uuid, uuid, uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_checks_ok(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_checks_ok(jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_promotion_review(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_promotion_review(text, uuid) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_order_start(text, uuid, uuid, boolean, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_order_start(text, uuid, uuid, boolean, text, integer, integer) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_payment_event_deliver(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_payment_event_deliver(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_checkout_pay(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_checkout_pay(text, uuid) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_order_retry(text, uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_order_retry(text, uuid, uuid, boolean) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_refund_due(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_refund_due(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_order_ask(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_order_ask(uuid, text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_alert(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_alert(uuid, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_order_rights_check(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_order_rights_check(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_campaign_poll(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_campaign_poll(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_sponsored_visit(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_sponsored_visit(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_order_json(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_order_json(uuid, boolean) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_order_view(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_order_view(text, uuid) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_my_orders(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_my_orders(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_order_request(text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_order_request(text, uuid, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_ops_state(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_ops_state(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_ops_act(text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_ops_act(text, text, uuid, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_sim_act(text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_sim_act(text, text, uuid, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_sync_public_core(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_sync_public_core(uuid) TO service_role;
