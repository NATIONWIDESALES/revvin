-- REVVIN pilot, step 2: pilot-only tables and server functions.
-- Additive only. Nothing here reads or changes an existing table.
-- Every table has row level security on and no policy, so neither visitors nor
-- signed-in 1.0 users can read or write a row directly. All access goes through
-- the pilot_ functions below, which check a pilot actor token or a link token.
-- The functions refuse to run unless pilot_settings has enabled = true, which
-- only the draft's fixture file sets. Rollback: db/pilot/step2_rollback.sql.

CREATE TABLE public.pilot_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.pilot_businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  trade text NOT NULL,
  metro text NOT NULL,
  service_areas text[] NOT NULL DEFAULT '{}',
  identity_status text NOT NULL DEFAULT 'unverified' CHECK (identity_status IN ('unverified', 'verified_test')),
  identity_checked_at timestamptz,
  fixture boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.pilot_actors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL CHECK (role IN ('owner', 'tester')),
  business_id uuid REFERENCES public.pilot_businesses(id) ON DELETE CASCADE,
  label text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((role = 'owner') = (business_id IS NOT NULL))
);
CREATE INDEX pilot_actors_business_idx ON public.pilot_actors (business_id);

CREATE TABLE public.pilot_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.pilot_businesses(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'private',
  publish_free boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_projects_business_idx ON public.pilot_projects (business_id);

CREATE TABLE public.pilot_project_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  version_no integer NOT NULL,
  trade text NOT NULL,
  metro text NOT NULL,
  area_label text NOT NULL,
  postal_code text,
  project_type text NOT NULL,
  problem text NOT NULL DEFAULT '',
  work text NOT NULL,
  kept text NOT NULL DEFAULT '',
  duration_days integer,
  completed_month text,
  materials text NOT NULL DEFAULT '',
  content_hash text NOT NULL,
  attest jsonb,
  attested_at timestamptz,
  screening text NOT NULL DEFAULT 'not_submitted' CHECK (screening IN ('not_submitted', 'pending_review', 'cleared_test', 'rejected')),
  screening_note text,
  screened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, version_no)
);

CREATE TABLE public.pilot_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.pilot_project_versions(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.pilot_businesses(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('after', 'before')),
  original bytea NOT NULL,
  original_type text NOT NULL,
  derivative bytea NOT NULL,
  derivative_sha text NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (version_id, kind)
);
CREATE INDEX pilot_assets_project_idx ON public.pilot_assets (project_id);
CREATE INDEX pilot_assets_business_idx ON public.pilot_assets (business_id);

CREATE TABLE public.pilot_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.pilot_project_versions(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('review', 'revoke')),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz,
  used_at timestamptz,
  voided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_links_version_idx ON public.pilot_links (version_id);
CREATE INDEX pilot_links_project_idx ON public.pilot_links (project_id);

CREATE TABLE public.pilot_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.pilot_project_versions(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  asset_id uuid REFERENCES public.pilot_assets(id) ON DELETE CASCADE,
  scope text NOT NULL CHECK (scope IN ('free_publication', 'paid_promotion')),
  location_label text NOT NULL,
  rights_source text NOT NULL,
  granted_by_name text NOT NULL,
  link_id uuid REFERENCES public.pilot_links(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  withdrawn_by text,
  withdrawn_reason text
);
CREATE INDEX pilot_permissions_version_idx ON public.pilot_permissions (version_id);
CREATE INDEX pilot_permissions_project_idx ON public.pilot_permissions (project_id);
CREATE INDEX pilot_permissions_asset_idx ON public.pilot_permissions (asset_id);
CREATE INDEX pilot_permissions_link_idx ON public.pilot_permissions (link_id);

CREATE TABLE public.pilot_permission_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  permission_id uuid NOT NULL REFERENCES public.pilot_permissions(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  event text NOT NULL CHECK (event IN ('granted', 'withdrawn')),
  actor text NOT NULL,
  note text,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_permission_events_permission_idx ON public.pilot_permission_events (permission_id);
CREATE INDEX pilot_permission_events_project_idx ON public.pilot_permission_events (project_id);

-- The public allowlist. Public functions read these two tables and nothing else.
CREATE TABLE public.pilot_public_projects (
  project_id uuid PRIMARY KEY REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  version_id uuid NOT NULL REFERENCES public.pilot_project_versions(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.pilot_businesses(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  metro text NOT NULL,
  trade text NOT NULL,
  content jsonb NOT NULL,
  paid_ok boolean NOT NULL DEFAULT false,
  published_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_public_projects_business_idx ON public.pilot_public_projects (business_id);
CREATE INDEX pilot_public_projects_version_idx ON public.pilot_public_projects (version_id);
CREATE INDEX pilot_public_projects_filter_idx ON public.pilot_public_projects (metro, trade);

CREATE TABLE public.pilot_public_assets (
  asset_id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.pilot_public_projects(project_id) ON DELETE CASCADE,
  kind text NOT NULL,
  derivative bytea NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL
);
CREATE INDEX pilot_public_assets_project_idx ON public.pilot_public_assets (project_id);

CREATE TABLE public.pilot_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  version_id uuid NOT NULL REFERENCES public.pilot_project_versions(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('simulated_active', 'stop_requested', 'stopped_confirmed', 'ended')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  stopped_at timestamptz
);
CREATE INDEX pilot_promotions_project_idx ON public.pilot_promotions (project_id);
CREATE INDEX pilot_promotions_version_idx ON public.pilot_promotions (version_id);

CREATE TABLE public.pilot_takedowns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  scope text NOT NULL CHECK (scope IN ('paid_promotion', 'all')),
  requested_by text NOT NULL,
  reason text,
  hidden_at timestamptz,
  copies_invalidated_at timestamptz,
  delivery_blocked_at timestamptz,
  provider_status text NOT NULL CHECK (provider_status IN ('not_applicable', 'requested', 'failed', 'acknowledged', 'escalated')),
  provider_attempts integer NOT NULL DEFAULT 0,
  provider_requested_at timestamptz,
  provider_ack_at timestamptz,
  escalated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_takedowns_project_idx ON public.pilot_takedowns (project_id);

CREATE TABLE public.pilot_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  project_id uuid NOT NULL REFERENCES public.pilot_projects(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.pilot_businesses(id) ON DELETE CASCADE,
  version_id uuid NOT NULL REFERENCES public.pilot_project_versions(id) ON DELETE CASCADE,
  source text NOT NULL,
  name text NOT NULL,
  postal_code text NOT NULL,
  work_needed text NOT NULL,
  timeframe text NOT NULL,
  contact_method text NOT NULL,
  contact_value text NOT NULL,
  authorized_at timestamptz NOT NULL,
  idempotency_key uuid NOT NULL UNIQUE,
  status text NOT NULL CHECK (status IN ('received', 'contacted', 'qualified', 'estimate_scheduled', 'estimate_issued', 'won', 'lost', 'duplicate', 'invalid', 'unanswered')),
  status_reason text,
  estimate_day date,
  duplicate_of uuid REFERENCES public.pilot_requests(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_requests_business_idx ON public.pilot_requests (business_id, created_at DESC);
CREATE INDEX pilot_requests_project_idx ON public.pilot_requests (project_id);
CREATE INDEX pilot_requests_version_idx ON public.pilot_requests (version_id);
CREATE INDEX pilot_requests_duplicate_idx ON public.pilot_requests (duplicate_of);

CREATE TABLE public.pilot_request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.pilot_requests(id) ON DELETE CASCADE,
  status text NOT NULL,
  reason text,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_request_events_request_idx ON public.pilot_request_events (request_id);

-- The sandbox notification sink. A delivered row is the delivery; nothing leaves the database.
CREATE TABLE public.pilot_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.pilot_requests(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.pilot_businesses(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('pending', 'delivered', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pilot_notifications_business_idx ON public.pilot_notifications (business_id);

REVOKE ALL ON public.pilot_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_settings TO service_role;
ALTER TABLE public.pilot_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_businesses FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_businesses TO service_role;
ALTER TABLE public.pilot_businesses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_actors FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_actors TO service_role;
ALTER TABLE public.pilot_actors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_projects FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_projects TO service_role;
ALTER TABLE public.pilot_projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_project_versions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_project_versions TO service_role;
ALTER TABLE public.pilot_project_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_assets FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_assets TO service_role;
ALTER TABLE public.pilot_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_links FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_links TO service_role;
ALTER TABLE public.pilot_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_permissions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_permissions TO service_role;
ALTER TABLE public.pilot_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_permission_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_permission_events TO service_role;
ALTER TABLE public.pilot_permission_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_public_projects FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_public_projects TO service_role;
ALTER TABLE public.pilot_public_projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_public_assets FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_public_assets TO service_role;
ALTER TABLE public.pilot_public_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_promotions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_promotions TO service_role;
ALTER TABLE public.pilot_promotions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_takedowns FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_takedowns TO service_role;
ALTER TABLE public.pilot_takedowns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_requests TO service_role;
ALTER TABLE public.pilot_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_request_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_request_events TO service_role;
ALTER TABLE public.pilot_request_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pilot_notifications FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pilot_notifications TO service_role;
ALTER TABLE public.pilot_notifications ENABLE ROW LEVEL SECURITY;

-- REVVIN pilot, step 2: server functions. Every one is SECURITY DEFINER with a
-- fixed search_path, checks pilot_guard() first, and derives the business from a
-- hashed actor token or link token. No function trusts a business id sent by a caller.

CREATE FUNCTION public.pilot_hash(p text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS
$$ SELECT encode(sha256(convert_to(coalesce(p, ''), 'UTF8')), 'hex') $$;

CREATE FUNCTION public.pilot_new_token() RETURNS text LANGUAGE sql VOLATILE SET search_path = public AS
$$ SELECT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') $$;

CREATE FUNCTION public.pilot_flag(p_key text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT coalesce((SELECT value = 'true'::jsonb FROM pilot_settings WHERE key = p_key), false) $$;

-- Fails closed: without the enabled row (set only by the draft fixtures) nothing runs.
CREATE FUNCTION public.pilot_guard() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT pilot_flag('enabled') THEN RAISE EXCEPTION 'pilot_disabled' USING ERRCODE = 'P0001'; END IF;
END $$;

CREATE FUNCTION public.pilot_actor(p_token text) RETURNS public.pilot_actors LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE a pilot_actors;
BEGIN
  PERFORM pilot_guard();
  SELECT * INTO a FROM pilot_actors WHERE token_hash = pilot_hash(p_token);
  IF a.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  RETURN a;
END $$;

CREATE FUNCTION public.pilot_owner(p_token text) RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE a pilot_actors;
BEGIN
  a := pilot_actor(p_token);
  IF a.role <> 'owner' THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  RETURN a.business_id;
END $$;

CREATE FUNCTION public.pilot_tester(p_token text) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE a pilot_actors;
BEGIN
  a := pilot_actor(p_token);
  IF a.role <> 'tester' THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
END $$;

CREATE FUNCTION public.pilot_slug(p text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS
$$ SELECT coalesce(nullif(left(trim(both '-' from regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]+', '-', 'g')), 48), ''), 'project') $$;

-- Text that names a street address, phone number or email is refused. Returns the reason or null.
CREATE FUNCTION public.pilot_text_issue(p text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN p ~ '\m\d{1,6}[A-Za-z]?\s+([NSEW]\.?\s+)?([A-Z][A-Za-z0-9''.]*\s+){1,3}(St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Blvd|Boulevard|Ln|Lane|Ct|Court|Pl|Place|Cir|Circle|Trl|Trail|Pkwy|Parkway|Ter|Terrace)\M' THEN 'street_address'
    WHEN p ~ '\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4}' THEN 'phone_number'
    WHEN p ~ '[^\s@]+@[^\s@]+\.[^\s@]+' THEN 'email_address'
    ELSE NULL END
$$;

-- US ZIP or Canadian postal code, normalised. Null when it is neither.
CREATE FUNCTION public.pilot_postal(p text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN trim(coalesce(p, '')) ~ '^\d{5}(-\d{4})?$' THEN left(trim(p), 5)
    WHEN upper(regexp_replace(coalesce(p, ''), '\s|-', '', 'g')) ~ '^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$'
      THEN left(upper(regexp_replace(p, '\s|-', '', 'g')), 3) || ' ' || right(upper(regexp_replace(p, '\s|-', '', 'g')), 3)
    ELSE NULL END
$$;

-- Whether a normalised postal code belongs to a pilot region. Other regions accept any valid code.
CREATE FUNCTION public.pilot_postal_in_metro(p_postal text, p_metro text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE p_metro
    WHEN 'greater-phoenix' THEN p_postal ~ '^85[0-3]\d\d$'
    WHEN 'dallas-fort-worth' THEN p_postal ~ '^7(5[0-4]|6[0-2])\d\d$'
    WHEN 'metro-vancouver' THEN p_postal ~ '^V[3-7][A-Z] '
    ELSE p_postal IS NOT NULL END
$$;

CREATE FUNCTION public.pilot_image_issue(p bytea) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN p IS NULL OR length(p) < 2000 THEN 'image_missing'
    WHEN length(p) > 1500000 THEN 'image_too_large'
    WHEN substring(p from 1 for 3) <> '\xffd8ff'::bytea THEN 'image_not_jpeg'
    WHEN position('\x45786966'::bytea in p) > 0 OR position('\x687474703a2f2f6e732e61646f6265'::bytea in p) > 0 THEN 'image_has_metadata'
    ELSE NULL END
$$;

CREATE FUNCTION public.pilot_version_json(v public.pilot_project_versions) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('version_id', v.id, 'version_no', v.version_no, 'trade', v.trade, 'metro', v.metro, 'area_label', v.area_label,
    'postal_code', v.postal_code, 'project_type', v.project_type, 'problem', v.problem, 'work', v.work, 'kept', v.kept,
    'duration_days', v.duration_days, 'completed_month', v.completed_month, 'materials', v.materials,
    'screening', v.screening, 'screening_note', v.screening_note, 'attested', v.attested_at IS NOT NULL,
    'assets', coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'width', a.width, 'height', a.height) ORDER BY a.kind) FROM pilot_assets a WHERE a.version_id = v.id), '[]'::jsonb))
$$;

-- Rebuilds the public allowlist row for a project from its approved version, or removes it.
CREATE FUNCTION public.pilot_sync_public(p_project uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

-- ---------- Owner ----------

CREATE FUNCTION public.pilot_create_business(p_name text, p_trade text, p_metro text, p_service_areas text[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b pilot_businesses; tok text := pilot_new_token(); areas text[];
BEGIN
  PERFORM pilot_guard();
  IF length(trim(coalesce(p_name, ''))) NOT BETWEEN 2 AND 80 OR pilot_text_issue(p_name) IS NOT NULL THEN RAISE EXCEPTION 'invalid_business_name' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(p_trade, '') !~ '^[a-z0-9-]{2,40}$' OR coalesce(p_metro, '') !~ '^[a-z0-9-]{2,40}$' THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  SELECT coalesce(array_agg(left(trim(x), 60)), '{}') INTO areas FROM unnest(coalesce(p_service_areas, '{}')) x WHERE length(trim(x)) >= 2 AND pilot_text_issue(x) IS NULL;
  INSERT INTO pilot_businesses (slug, name, trade, metro, service_areas)
    VALUES (pilot_slug(p_name) || '-' || left(replace(gen_random_uuid()::text, '-', ''), 5), trim(p_name), p_trade, p_metro, areas[1:8]) RETURNING * INTO b;
  INSERT INTO pilot_actors (role, business_id, label, token_hash) VALUES ('owner', b.id, 'Owner of ' || b.name, pilot_hash(tok));
  RETURN jsonb_build_object('token', tok, 'business', jsonb_build_object('id', b.id, 'slug', b.slug, 'name', b.name));
END $$;

-- p_fields: trade, metro, area_label, postal_code, project_type, problem, work, kept, duration_days, completed_month, materials
-- p_photos: [{kind, original, original_type, derivative, width, height}] with base64 bodies, or {kind, keep: true}
CREATE FUNCTION public.pilot_save_project(p_token text, p_project_id uuid, p_fields jsonb, p_photos jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); p pilot_projects; prev pilot_project_versions; v pilot_project_versions;
  f jsonb := coalesce(p_fields, '{}'::jsonb); k text; issue text; postal text; ph jsonb; der bytea; orig bytea; hash text; shas text := ''; dur integer; n integer;
BEGIN
  IF pilot_flag('fail_saves') THEN RAISE EXCEPTION 'pilot_save_failed' USING ERRCODE = 'P0001'; END IF;
  IF p_project_id IS NOT NULL THEN
    SELECT * INTO p FROM pilot_projects WHERE id = p_project_id AND business_id = biz;
    IF p.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO prev FROM pilot_project_versions WHERE project_id = p.id ORDER BY version_no DESC LIMIT 1;
  END IF;
  IF length(trim(coalesce(f->>'project_type', ''))) NOT BETWEEN 3 AND 80 THEN RAISE EXCEPTION 'invalid_project_type' USING ERRCODE = 'P0001'; END IF;
  IF length(trim(coalesce(f->>'work', ''))) NOT BETWEEN 10 AND 700 THEN RAISE EXCEPTION 'invalid_work' USING ERRCODE = 'P0001'; END IF;
  IF length(trim(coalesce(f->>'area_label', ''))) NOT BETWEEN 2 AND 60 OR (f->>'area_label') ~ '\d{4,}' THEN RAISE EXCEPTION 'invalid_area' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(f->>'trade', '') !~ '^[a-z0-9-]{2,40}$' OR coalesce(f->>'metro', '') !~ '^[a-z0-9-]{2,40}$' THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
  FOREACH k IN ARRAY ARRAY['area_label', 'project_type', 'problem', 'work', 'kept', 'materials'] LOOP
    IF length(coalesce(f->>k, '')) > 700 THEN RAISE EXCEPTION 'too_long:%', k USING ERRCODE = 'P0001'; END IF;
    issue := pilot_text_issue(f->>k);
    IF issue IS NOT NULL THEN RAISE EXCEPTION '%:%', issue, k USING ERRCODE = 'P0001'; END IF;
  END LOOP;
  IF coalesce(f->>'postal_code', '') <> '' THEN
    postal := pilot_postal(f->>'postal_code');
    IF postal IS NULL THEN RAISE EXCEPTION 'invalid_postal' USING ERRCODE = 'P0001'; END IF;
    IF NOT pilot_postal_in_metro(postal, f->>'metro') THEN RAISE EXCEPTION 'postal_outside_area' USING ERRCODE = 'P0001'; END IF;
  END IF;
  IF coalesce(f->>'duration_days', '') <> '' THEN
    IF (f->>'duration_days') !~ '^\d{1,3}$' OR (f->>'duration_days')::int NOT BETWEEN 1 AND 365 THEN RAISE EXCEPTION 'invalid_duration' USING ERRCODE = 'P0001'; END IF;
    dur := (f->>'duration_days')::int;
  END IF;
  IF coalesce(f->>'completed_month', '') <> '' AND ((f->>'completed_month') !~ '^\d{4}-(0[1-9]|1[0-2])$' OR (f->>'completed_month') > to_char(now(), 'YYYY-MM')) THEN RAISE EXCEPTION 'invalid_month' USING ERRCODE = 'P0001'; END IF;

  IF p.id IS NULL THEN
    INSERT INTO pilot_projects (business_id, slug) VALUES (biz, pilot_slug((f->>'project_type') || ' ' || (f->>'area_label')) || '-' || left(replace(gen_random_uuid()::text, '-', ''), 6)) RETURNING * INTO p;
  END IF;
  INSERT INTO pilot_project_versions (project_id, version_no, trade, metro, area_label, postal_code, project_type, problem, work, kept, duration_days, completed_month, materials, content_hash)
    VALUES (p.id, coalesce(prev.version_no, 0) + 1, f->>'trade', f->>'metro', trim(f->>'area_label'), postal, trim(f->>'project_type'), trim(coalesce(f->>'problem', '')), trim(f->>'work'),
      trim(coalesce(f->>'kept', '')), dur, nullif(f->>'completed_month', ''), trim(coalesce(f->>'materials', '')), 'pending') RETURNING * INTO v;
  FOR ph IN SELECT * FROM jsonb_array_elements(coalesce(p_photos, '[]'::jsonb)) LOOP
    IF (ph->>'kind') NOT IN ('after', 'before') THEN RAISE EXCEPTION 'invalid_photo' USING ERRCODE = 'P0001'; END IF;
    IF coalesce((ph->>'keep')::boolean, false) THEN
      IF prev.id IS NULL THEN RAISE EXCEPTION 'invalid_photo' USING ERRCODE = 'P0001'; END IF;
      INSERT INTO pilot_assets (version_id, project_id, business_id, kind, original, original_type, derivative, derivative_sha, width, height)
        SELECT v.id, p.id, biz, a.kind, a.original, a.original_type, a.derivative, a.derivative_sha, a.width, a.height FROM pilot_assets a WHERE a.version_id = prev.id AND a.kind = ph->>'kind';
    ELSE
      BEGIN
        der := decode(ph->>'derivative', 'base64'); orig := decode(ph->>'original', 'base64');
      EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'invalid_photo' USING ERRCODE = 'P0001'; END;
      issue := pilot_image_issue(der);
      IF issue IS NOT NULL THEN RAISE EXCEPTION '%', issue USING ERRCODE = 'P0001'; END IF;
      IF orig IS NULL OR length(orig) > 12000000 OR coalesce(ph->>'original_type', '') !~ '^image/(jpeg|png|webp)$' THEN RAISE EXCEPTION 'invalid_photo' USING ERRCODE = 'P0001'; END IF;
      IF coalesce((ph->>'width')::int, 0) NOT BETWEEN 600 AND 1600 OR coalesce((ph->>'height')::int, 0) NOT BETWEEN 200 AND 1600 THEN RAISE EXCEPTION 'invalid_photo_size' USING ERRCODE = 'P0001'; END IF;
      INSERT INTO pilot_assets (version_id, project_id, business_id, kind, original, original_type, derivative, derivative_sha, width, height)
        VALUES (v.id, p.id, biz, ph->>'kind', orig, ph->>'original_type', der, encode(sha256(der), 'hex'), (ph->>'width')::int, (ph->>'height')::int);
    END IF;
  END LOOP;
  SELECT count(*) INTO n FROM pilot_assets WHERE version_id = v.id AND kind = 'after';
  IF n <> 1 THEN RAISE EXCEPTION 'photo_required' USING ERRCODE = 'P0001'; END IF;
  SELECT string_agg(kind || derivative_sha, ',' ORDER BY kind) INTO shas FROM pilot_assets WHERE version_id = v.id;
  hash := pilot_hash(concat_ws('|', v.trade, v.metro, v.area_label, v.postal_code, v.project_type, v.problem, v.work, v.kept, v.duration_days::text, v.completed_month, v.materials, shas));
  IF prev.id IS NOT NULL AND prev.content_hash = hash THEN
    -- Nothing changed, so the earlier version and its approvals stand.
    DELETE FROM pilot_project_versions WHERE id = v.id;
    RETURN jsonb_build_object('project_id', p.id, 'slug', p.slug, 'version_id', prev.id, 'version_no', prev.version_no, 'changed', false);
  END IF;
  UPDATE pilot_project_versions SET content_hash = hash WHERE id = v.id;
  -- A changed photo or scope needs fresh approval: open review links for older versions stop working.
  UPDATE pilot_links SET voided_at = now() WHERE project_id = p.id AND kind = 'review' AND used_at IS NULL AND voided_at IS NULL;
  UPDATE pilot_projects SET updated_at = now() WHERE id = p.id;
  RETURN jsonb_build_object('project_id', p.id, 'slug', p.slug, 'version_id', v.id, 'version_no', v.version_no, 'changed', true);
END $$;

-- The contractor's own statements. Any visible identifier sends the version back for correction.
-- Clean answers do not publish anything: with no automated photo check, the version waits in review.
CREATE FUNCTION public.pilot_attest(p_token text, p_version_id uuid, p_attest jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); v pilot_project_versions; a jsonb := coalesce(p_attest, '{}'::jsonb); seen text[] := '{}'; k text; st text; note text;
BEGIN
  SELECT ver.* INTO v FROM pilot_project_versions ver JOIN pilot_projects p ON p.id = ver.project_id WHERE ver.id = p_version_id AND p.business_id = biz;
  IF v.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  IF v.version_no <> (SELECT max(version_no) FROM pilot_project_versions WHERE project_id = v.project_id) THEN RAISE EXCEPTION 'version_superseded' USING ERRCODE = 'P0001'; END IF;
  IF (a->>'authority') IS DISTINCT FROM 'true' OR (a->>'photo_rights') IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'authority_required' USING ERRCODE = 'P0001'; END IF;
  FOREACH k IN ARRAY ARRAY['street_numbers', 'faces', 'plates', 'personal_info'] LOOP
    IF (a->>k) NOT IN ('visible', 'not_visible') OR (a->>k) IS NULL THEN RAISE EXCEPTION 'answer_required:%', k USING ERRCODE = 'P0001'; END IF;
    IF (a->>k) = 'visible' THEN seen := seen || k; END IF;
  END LOOP;
  IF array_length(seen, 1) > 0 THEN st := 'rejected'; note := 'contractor_reported:' || array_to_string(seen, ',');
  ELSE st := 'pending_review'; note := 'no_automated_photo_check'; END IF;
  UPDATE pilot_project_versions SET attest = a, attested_at = now(), screening = st, screening_note = note, screened_at = CASE WHEN st = 'rejected' THEN now() END WHERE id = v.id;
  PERFORM pilot_sync_public(v.project_id);
  RETURN jsonb_build_object('screening', st, 'note', note);
END $$;

CREATE FUNCTION public.pilot_create_review_link(p_token text, p_version_id uuid, p_hours integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); v pilot_project_versions; tok text := pilot_new_token(); exp timestamptz;
BEGIN
  SELECT ver.* INTO v FROM pilot_project_versions ver JOIN pilot_projects p ON p.id = ver.project_id WHERE ver.id = p_version_id AND p.business_id = biz;
  IF v.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  IF v.version_no <> (SELECT max(version_no) FROM pilot_project_versions WHERE project_id = v.project_id) THEN RAISE EXCEPTION 'version_superseded' USING ERRCODE = 'P0001'; END IF;
  IF (SELECT identity_status FROM pilot_businesses WHERE id = biz) <> 'verified_test' THEN RAISE EXCEPTION 'identity_required' USING ERRCODE = 'P0001'; END IF;
  IF v.attested_at IS NULL THEN RAISE EXCEPTION 'attestation_required' USING ERRCODE = 'P0001'; END IF;
  IF v.screening <> 'cleared_test' THEN RAISE EXCEPTION 'screening_required' USING ERRCODE = 'P0001'; END IF;
  exp := now() + make_interval(hours => least(greatest(coalesce(p_hours, 72), 1), 168));
  UPDATE pilot_links SET voided_at = now() WHERE project_id = v.project_id AND kind = 'review' AND used_at IS NULL AND voided_at IS NULL;
  INSERT INTO pilot_links (version_id, project_id, kind, token_hash, expires_at) VALUES (v.id, v.project_id, 'review', pilot_hash(tok), exp);
  RETURN jsonb_build_object('token', tok, 'expires_at', exp);
END $$;

CREATE FUNCTION public.pilot_set_publish(p_token text, p_project_id uuid, p_on boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); st text;
BEGIN
  UPDATE pilot_projects SET publish_free = coalesce(p_on, false), status = CASE WHEN p_on THEN 'private' ELSE status END WHERE id = p_project_id AND business_id = biz;
  IF NOT FOUND THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  PERFORM pilot_sync_public(p_project_id);
  SELECT status INTO st FROM pilot_projects WHERE id = p_project_id;
  IF p_on AND st <> 'published' THEN RAISE EXCEPTION 'not_ready_to_publish' USING ERRCODE = 'P0001'; END IF;
  RETURN jsonb_build_object('status', st);
END $$;

CREATE FUNCTION public.pilot_my_business(p_token text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token);
BEGIN
  RETURN (SELECT jsonb_build_object('id', b.id, 'slug', b.slug, 'name', b.name, 'trade', b.trade, 'metro', b.metro, 'service_areas', to_jsonb(b.service_areas),
    'identity_status', b.identity_status, 'fixture', b.fixture,
    'projects', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'slug', p.slug, 'status', p.status, 'publish_free', p.publish_free,
        'latest', (SELECT pilot_version_json(ver) FROM pilot_project_versions ver WHERE ver.project_id = p.id ORDER BY ver.version_no DESC LIMIT 1),
        'public_version_id', (SELECT pp.version_id FROM pilot_public_projects pp WHERE pp.project_id = p.id),
        'paid_ok', coalesce((SELECT pp.paid_ok FROM pilot_public_projects pp WHERE pp.project_id = p.id), false),
        'review_link', (SELECT jsonb_build_object('version_id', l.version_id, 'expires_at', l.expires_at, 'used', l.used_at IS NOT NULL, 'expired', l.used_at IS NULL AND l.expires_at <= now())
          FROM pilot_links l WHERE l.project_id = p.id AND l.kind = 'review' AND l.voided_at IS NULL ORDER BY l.created_at DESC LIMIT 1),
        'permissions', coalesce((SELECT jsonb_agg(jsonb_build_object('version_id', pe.version_id, 'asset_id', pe.asset_id, 'scope', pe.scope, 'location_label', pe.location_label,
            'rights_source', pe.rights_source, 'granted_at', pe.granted_at, 'withdrawn_at', pe.withdrawn_at) ORDER BY pe.granted_at) FROM pilot_permissions pe WHERE pe.project_id = p.id), '[]'::jsonb),
        'promotion', (SELECT jsonb_build_object('status', pr.status, 'ends_at', pr.ends_at) FROM pilot_promotions pr WHERE pr.project_id = p.id ORDER BY pr.started_at DESC LIMIT 1),
        'takedown', (SELECT jsonb_build_object('scope', t.scope, 'provider_status', t.provider_status, 'created_at', t.created_at, 'provider_ack_at', t.provider_ack_at) FROM pilot_takedowns t WHERE t.project_id = p.id ORDER BY t.created_at DESC LIMIT 1)
      ) ORDER BY p.created_at DESC) FROM pilot_projects p WHERE p.business_id = b.id), '[]'::jsonb))
    FROM pilot_businesses b WHERE b.id = biz);
END $$;

CREATE FUNCTION public.pilot_my_asset(p_token text, p_asset_id uuid) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); out text;
BEGIN
  SELECT encode(derivative, 'base64') INTO out FROM pilot_assets WHERE id = p_asset_id AND business_id = biz;
  IF out IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  RETURN out;
END $$;

-- ---------- Homeowner (property owner) review ----------

CREATE FUNCTION public.pilot_link(p_token text, p_kind text) RETURNS public.pilot_links LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE l pilot_links;
BEGIN
  PERFORM pilot_guard();
  SELECT * INTO l FROM pilot_links WHERE token_hash = pilot_hash(p_token) AND kind = p_kind;
  RETURN l;
END $$;

CREATE FUNCTION public.pilot_review_state(l public.pilot_links) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN l.id IS NULL THEN 'not_found'
    WHEN l.voided_at IS NOT NULL THEN 'replaced'
    WHEN l.used_at IS NOT NULL THEN 'used'
    WHEN l.expires_at <= now() THEN 'expired'
    WHEN l.version_id <> (SELECT id FROM pilot_project_versions WHERE project_id = l.project_id ORDER BY version_no DESC LIMIT 1) THEN 'replaced'
    WHEN (SELECT screening FROM pilot_project_versions WHERE id = l.version_id) <> 'cleared_test' THEN 'replaced'
    ELSE 'open' END
$$;

CREATE FUNCTION public.pilot_review_open(p_link text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE l pilot_links := pilot_link(p_link, 'review'); st text; v pilot_project_versions; b pilot_businesses;
BEGIN
  st := pilot_review_state(l);
  -- A closed link returns its state and nothing else.
  IF st <> 'open' THEN RETURN jsonb_build_object('state', st); END IF;
  SELECT * INTO v FROM pilot_project_versions WHERE id = l.version_id;
  SELECT bz.* INTO b FROM pilot_businesses bz JOIN pilot_projects p ON p.business_id = bz.id WHERE p.id = l.project_id;
  RETURN jsonb_build_object('state', 'open', 'expires_at', l.expires_at, 'business', jsonb_build_object('name', b.name, 'fixture', b.fixture),
    'location_labels', jsonb_build_array(v.area_label, 'Region only'),
    'content', pilot_version_json(v) - 'postal_code' - 'screening' - 'screening_note' - 'attested',
    'images', (SELECT jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'data', encode(a.derivative, 'base64')) ORDER BY a.kind) FROM pilot_assets a WHERE a.version_id = v.id));
END $$;

CREATE FUNCTION public.pilot_review_decide(p_link text, p_name text, p_asset_ids uuid[], p_free boolean, p_paid boolean, p_location_label text, p_rights_source text, p_confirm boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l pilot_links := pilot_link(p_link, 'review'); st text; v pilot_project_versions; label text; sc text; aid uuid; pid uuid; tok text := pilot_new_token();
BEGIN
  IF pilot_flag('fail_saves') THEN RAISE EXCEPTION 'pilot_save_failed' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO l FROM pilot_links WHERE id = l.id FOR UPDATE;
  st := pilot_review_state(l);
  IF st <> 'open' THEN RAISE EXCEPTION 'link_%', st USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO v FROM pilot_project_versions WHERE id = l.version_id;
  IF length(trim(coalesce(p_name, ''))) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'name_required' USING ERRCODE = 'P0001'; END IF;
  IF p_confirm IS DISTINCT FROM true THEN RAISE EXCEPTION 'confirmation_required' USING ERRCODE = 'P0001'; END IF;
  IF NOT (coalesce(p_free, false) OR coalesce(p_paid, false)) THEN RAISE EXCEPTION 'scope_required' USING ERRCODE = 'P0001'; END IF;
  IF p_rights_source NOT IN ('contractor_took_photos_with_my_permission', 'i_took_photos') OR p_rights_source IS NULL THEN RAISE EXCEPTION 'rights_required' USING ERRCODE = 'P0001'; END IF;
  label := CASE WHEN p_location_label = v.area_label THEN v.area_label WHEN p_location_label = 'Region only' THEN 'Region only' END;
  IF label IS NULL THEN RAISE EXCEPTION 'location_required' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pilot_assets a WHERE a.version_id = v.id AND a.kind = 'after' AND a.id = ANY (coalesce(p_asset_ids, '{}'))) THEN RAISE EXCEPTION 'main_photo_required' USING ERRCODE = 'P0001'; END IF;
  FOREACH sc IN ARRAY ARRAY['free_publication', 'paid_promotion'] LOOP
    CONTINUE WHEN (sc = 'free_publication' AND NOT coalesce(p_free, false)) OR (sc = 'paid_promotion' AND NOT coalesce(p_paid, false));
    INSERT INTO pilot_permissions (version_id, project_id, asset_id, scope, location_label, rights_source, granted_by_name, link_id)
      VALUES (v.id, v.project_id, NULL, sc, label, p_rights_source, trim(p_name), l.id) RETURNING id INTO pid;
    INSERT INTO pilot_permission_events (permission_id, project_id, event, actor) VALUES (pid, v.project_id, 'granted', 'property_owner');
    FOR aid IN SELECT a.id FROM pilot_assets a WHERE a.version_id = v.id AND a.id = ANY (p_asset_ids) LOOP
      INSERT INTO pilot_permissions (version_id, project_id, asset_id, scope, location_label, rights_source, granted_by_name, link_id)
        VALUES (v.id, v.project_id, aid, sc, label, p_rights_source, trim(p_name), l.id) RETURNING id INTO pid;
      INSERT INTO pilot_permission_events (permission_id, project_id, event, actor) VALUES (pid, v.project_id, 'granted', 'property_owner');
    END LOOP;
  END LOOP;
  UPDATE pilot_links SET used_at = now() WHERE id = l.id;
  -- Earlier withdrawal links for this project keep working; this adds one for the new approval.
  INSERT INTO pilot_links (version_id, project_id, kind, token_hash) VALUES (v.id, v.project_id, 'revoke', pilot_hash(tok));
  PERFORM pilot_sync_public(v.project_id);
  RETURN jsonb_build_object('revoke_token', tok, 'free', coalesce(p_free, false), 'paid', coalesce(p_paid, false));
END $$;

-- ---------- Withdrawal ----------

CREATE FUNCTION public.pilot_do_withdraw(p_project uuid, p_scope text, p_by text, p_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pe record; promo pilot_promotions; t uuid; prov text := 'not_applicable'; had_public boolean;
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
  INSERT INTO pilot_takedowns (project_id, scope, requested_by, reason, hidden_at, copies_invalidated_at, delivery_blocked_at, provider_status, provider_attempts, provider_requested_at)
    VALUES (p_project, p_scope, p_by, left(p_reason, 300), CASE WHEN p_scope = 'all' AND had_public THEN now() END, CASE WHEN p_scope = 'all' AND had_public THEN now() END, now(),
      prov, CASE WHEN promo.id IS NOT NULL THEN 1 ELSE 0 END, CASE WHEN promo.id IS NOT NULL THEN now() END) RETURNING id INTO t;
  RETURN t;
END $$;

CREATE FUNCTION public.pilot_takedown_json(p_project uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('scope', t.scope, 'hidden', t.hidden_at IS NOT NULL, 'provider_status', t.provider_status, 'created_at', t.created_at, 'provider_ack_at', t.provider_ack_at)
  FROM pilot_takedowns t WHERE t.project_id = p_project ORDER BY t.created_at DESC LIMIT 1
$$;

CREATE FUNCTION public.pilot_revoke_open(p_link text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE l pilot_links := pilot_link(p_link, 'revoke'); v pilot_project_versions; b pilot_businesses;
BEGIN
  IF l.id IS NULL THEN RETURN jsonb_build_object('state', 'not_found'); END IF;
  SELECT * INTO v FROM pilot_project_versions WHERE id = l.version_id;
  SELECT bz.* INTO b FROM pilot_businesses bz JOIN pilot_projects p ON p.business_id = bz.id WHERE p.id = l.project_id;
  RETURN jsonb_build_object('state', 'open', 'business', b.name, 'project_type', v.project_type,
    'free_active', EXISTS (SELECT 1 FROM pilot_permissions WHERE project_id = l.project_id AND asset_id IS NULL AND scope = 'free_publication' AND withdrawn_at IS NULL),
    'paid_active', EXISTS (SELECT 1 FROM pilot_permissions WHERE project_id = l.project_id AND asset_id IS NULL AND scope = 'paid_promotion' AND withdrawn_at IS NULL),
    'public_now', EXISTS (SELECT 1 FROM pilot_public_projects WHERE project_id = l.project_id),
    'takedown', pilot_takedown_json(l.project_id));
END $$;

CREATE FUNCTION public.pilot_revoke(p_link text, p_scope text, p_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l pilot_links := pilot_link(p_link, 'revoke');
BEGIN
  IF l.id IS NULL THEN RAISE EXCEPTION 'link_not_found' USING ERRCODE = 'P0001'; END IF;
  IF p_scope NOT IN ('paid_promotion', 'all') OR p_scope IS NULL THEN RAISE EXCEPTION 'scope_required' USING ERRCODE = 'P0001'; END IF;
  IF pilot_flag('fail_saves') THEN RAISE EXCEPTION 'pilot_save_failed' USING ERRCODE = 'P0001'; END IF;
  PERFORM pilot_do_withdraw(l.project_id, p_scope, 'property_owner', p_reason);
  RETURN pilot_revoke_open(p_link);
END $$;

CREATE FUNCTION public.pilot_owner_withdraw(p_token text, p_project_id uuid, p_scope text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pilot_projects WHERE id = p_project_id AND business_id = biz) THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  IF p_scope NOT IN ('paid_promotion', 'all') OR p_scope IS NULL THEN RAISE EXCEPTION 'scope_required' USING ERRCODE = 'P0001'; END IF;
  PERFORM pilot_do_withdraw(p_project_id, p_scope, 'contractor', NULL);
  RETURN pilot_takedown_json(p_project_id);
END $$;

-- ---------- Public allowlist reads ----------

CREATE FUNCTION public.pilot_public_list(p_metro text, p_trade text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_guard();
  RETURN coalesce((SELECT jsonb_agg(x.content ORDER BY x.published_at DESC, x.slug) FROM (
    SELECT content, published_at, slug FROM pilot_public_projects
    WHERE (coalesce(p_metro, '') = '' OR metro = p_metro) AND (coalesce(p_trade, '') = '' OR trade = p_trade)
    ORDER BY published_at DESC, slug LIMIT 60) x), '[]'::jsonb);
END $$;

CREATE FUNCTION public.pilot_public_project(p_slug text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_guard();
  RETURN (SELECT pp.content || jsonb_build_object('paid_ok', pp.paid_ok,
      'sponsored_now', pp.paid_ok AND EXISTS (SELECT 1 FROM pilot_promotions pr WHERE pr.project_id = pp.project_id AND pr.status = 'simulated_active' AND pr.ends_at > now()))
    FROM pilot_public_projects pp WHERE pp.slug = p_slug);
END $$;

CREATE FUNCTION public.pilot_public_asset(p_asset_id uuid) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_guard();
  RETURN (SELECT encode(derivative, 'base64') FROM pilot_public_assets WHERE asset_id = p_asset_id);
END $$;

CREATE FUNCTION public.pilot_public_business(p_slug text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_guard();
  RETURN (SELECT jsonb_build_object('name', b.name, 'slug', b.slug, 'trade', b.trade, 'metro', b.metro, 'fixture', b.fixture, 'service_areas', to_jsonb(b.service_areas),
      'projects', (SELECT jsonb_agg(pp.content ORDER BY pp.published_at DESC, pp.slug) FROM pilot_public_projects pp WHERE pp.business_id = b.id))
    FROM pilot_businesses b WHERE b.slug = p_slug AND b.identity_status = 'verified_test' AND EXISTS (SELECT 1 FROM pilot_public_projects pp WHERE pp.business_id = b.id));
END $$;

-- ---------- Estimate requests ----------

CREATE FUNCTION public.pilot_submit_request(p_slug text, p_source text, p_name text, p_postal text, p_work text, p_timeframe text, p_method text, p_value text, p_authorized boolean, p_key uuid, p_trap text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
  IF p_source NOT IN ('page', 'business_page', 'share', 'qr', 'estimate', 'own_ad', 'sponsored') OR p_source IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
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

CREATE FUNCTION public.pilot_inbox(p_token text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token);
BEGIN
  RETURN coalesce((SELECT jsonb_agg(x.j ORDER BY x.created_at DESC, x.id) FROM (
    SELECT r.created_at, r.id, jsonb_build_object('id', r.id, 'reference', r.reference, 'project_slug', p.slug, 'project_type', v.project_type, 'source', r.source,
      'name', r.name, 'postal_code', r.postal_code, 'work_needed', r.work_needed, 'timeframe', r.timeframe, 'contact_method', r.contact_method, 'contact_value', r.contact_value,
      'status', r.status, 'status_reason', r.status_reason, 'estimate_day', r.estimate_day, 'created_at', r.created_at, 'updated_at', r.updated_at,
      'notification', (SELECT n.status FROM pilot_notifications n WHERE n.request_id = r.id),
      'events', (SELECT jsonb_agg(jsonb_build_object('status', e.status, 'reason', e.reason, 'at', e.at) ORDER BY e.at) FROM pilot_request_events e WHERE e.request_id = r.id)) AS j
    FROM pilot_requests r JOIN pilot_projects p ON p.id = r.project_id JOIN pilot_project_versions v ON v.id = r.version_id
    WHERE r.business_id = biz ORDER BY r.created_at DESC, r.id LIMIT 200) x), '[]'::jsonb);
END $$;

CREATE FUNCTION public.pilot_request_update(p_token text, p_request_id uuid, p_status text, p_reason text, p_estimate_day date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); r pilot_requests;
BEGIN
  SELECT * INTO r FROM pilot_requests WHERE id = p_request_id AND business_id = biz FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  IF p_status NOT IN ('received', 'contacted', 'qualified', 'estimate_scheduled', 'estimate_issued', 'won', 'lost', 'duplicate', 'invalid', 'unanswered') OR p_status IS NULL THEN RAISE EXCEPTION 'invalid_status' USING ERRCODE = 'P0001'; END IF;
  IF p_status IN ('lost', 'duplicate', 'invalid') AND length(trim(coalesce(p_reason, ''))) < 3 THEN RAISE EXCEPTION 'reason_required' USING ERRCODE = 'P0001'; END IF;
  IF p_status = 'estimate_scheduled' AND p_estimate_day IS NULL THEN RAISE EXCEPTION 'day_required' USING ERRCODE = 'P0001'; END IF;
  UPDATE pilot_requests SET status = p_status, status_reason = nullif(left(trim(coalesce(p_reason, '')), 300), ''), estimate_day = coalesce(p_estimate_day, estimate_day), updated_at = now() WHERE id = r.id;
  INSERT INTO pilot_request_events (request_id, status, reason) VALUES (r.id, p_status, nullif(left(trim(coalesce(p_reason, '')), 300), ''));
  RETURN jsonb_build_object('status', p_status);
END $$;

-- ---------- Tester (draft fixtures only; no tester actor exists anywhere else) ----------

CREATE FUNCTION public.pilot_tester_state(p_token text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pilot_tester(p_token);
  RETURN jsonb_build_object(
    'settings', (SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb) FROM pilot_settings),
    'businesses', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'slug', b.slug, 'name', b.name, 'identity_status', b.identity_status, 'fixture', b.fixture) ORDER BY b.created_at), '[]'::jsonb) FROM pilot_businesses b),
    'versions', (SELECT coalesce(jsonb_agg(jsonb_build_object('version_id', v.id, 'project_id', v.project_id, 'business', b.name, 'project_type', v.project_type, 'version_no', v.version_no, 'screening', v.screening, 'note', v.screening_note) ORDER BY v.created_at DESC), '[]'::jsonb)
      FROM pilot_project_versions v JOIN pilot_projects p ON p.id = v.project_id JOIN pilot_businesses b ON b.id = p.business_id WHERE v.screening = 'pending_review'),
    'projects', (SELECT coalesce(jsonb_agg(jsonb_build_object('project_id', pp.project_id, 'slug', pp.slug, 'business', b.name, 'paid_ok', pp.paid_ok,
        'promotion', (SELECT pr.status FROM pilot_promotions pr WHERE pr.project_id = pp.project_id ORDER BY pr.started_at DESC LIMIT 1),
        'link_open', EXISTS (SELECT 1 FROM pilot_links l WHERE l.project_id = pp.project_id AND l.kind = 'review' AND l.used_at IS NULL AND l.voided_at IS NULL AND l.expires_at > now())) ORDER BY pp.published_at DESC), '[]'::jsonb)
      FROM pilot_public_projects pp JOIN pilot_businesses b ON b.id = pp.business_id),
    'takedowns', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'project_id', t.project_id, 'scope', t.scope, 'provider_status', t.provider_status, 'attempts', t.provider_attempts, 'created_at', t.created_at) ORDER BY t.created_at DESC), '[]'::jsonb) FROM pilot_takedowns t),
    'notifications', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'business', b.name, 'reference', r.reference, 'status', n.status, 'attempts', n.attempts) ORDER BY n.created_at DESC), '[]'::jsonb)
      FROM pilot_notifications n JOIN pilot_requests r ON r.id = n.request_id JOIN pilot_businesses b ON b.id = n.business_id));
END $$;

CREATE FUNCTION public.pilot_tester_act(p_token text, p_action text, p_id uuid, p_value text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tok text; t pilot_takedowns; pid uuid; n integer;
BEGIN
  PERFORM pilot_tester(p_token);
  CASE p_action
  WHEN 'identity' THEN
    IF p_value NOT IN ('verified_test', 'unverified') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_businesses SET identity_status = p_value, identity_checked_at = now() WHERE id = p_id;
    FOR pid IN SELECT id FROM pilot_projects WHERE business_id = p_id LOOP PERFORM pilot_sync_public(pid); END LOOP;
  WHEN 'screen' THEN
    IF p_value NOT IN ('cleared_test', 'rejected') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_project_versions SET screening = p_value, screening_note = 'tester_decision_not_a_human_review', screened_at = now() WHERE id = p_id AND screening = 'pending_review' RETURNING project_id INTO pid;
    IF pid IS NULL THEN RAISE EXCEPTION 'not_pending' USING ERRCODE = 'P0001'; END IF;
    PERFORM pilot_sync_public(pid);
  WHEN 'setting' THEN
    IF p_value NOT IN ('fail_saves:on', 'fail_saves:off', 'notify_fail:on', 'notify_fail:off', 'provider_fail:on', 'provider_fail:off') THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    INSERT INTO pilot_settings (key, value) VALUES (split_part(p_value, ':', 1), to_jsonb(split_part(p_value, ':', 2) = 'on'))
      ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now();
  WHEN 'owner_token' THEN
    IF NOT EXISTS (SELECT 1 FROM pilot_businesses WHERE id = p_id) THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    tok := pilot_new_token();
    INSERT INTO pilot_actors (role, business_id, label, token_hash) VALUES ('owner', p_id, 'Tester acting as owner', pilot_hash(tok));
    RETURN jsonb_build_object('token', tok, 'business', (SELECT jsonb_build_object('id', id, 'slug', slug, 'name', name) FROM pilot_businesses WHERE id = p_id));
  WHEN 'expire_link' THEN
    UPDATE pilot_links SET expires_at = now() - interval '1 second' WHERE project_id = p_id AND kind = 'review' AND used_at IS NULL AND voided_at IS NULL;
  WHEN 'start_promotion' THEN
    IF NOT coalesce((SELECT paid_ok FROM pilot_public_projects WHERE project_id = p_id), false) THEN RAISE EXCEPTION 'paid_permission_required' USING ERRCODE = 'P0001'; END IF;
    IF EXISTS (SELECT 1 FROM pilot_promotions WHERE project_id = p_id AND status IN ('simulated_active', 'stop_requested')) THEN RAISE EXCEPTION 'already_running' USING ERRCODE = 'P0001'; END IF;
    INSERT INTO pilot_promotions (project_id, version_id, status, ends_at) SELECT project_id, version_id, 'simulated_active', now() + interval '7 days' FROM pilot_public_projects WHERE project_id = p_id;
  WHEN 'end_promotion' THEN
    UPDATE pilot_promotions SET status = 'ended', stopped_at = now() WHERE project_id = p_id AND status = 'simulated_active';
  WHEN 'provider_ack' THEN
    UPDATE pilot_takedowns SET provider_status = 'acknowledged', provider_ack_at = now() WHERE id = p_id AND provider_status IN ('requested', 'failed', 'escalated') RETURNING * INTO t;
    IF t.id IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    UPDATE pilot_promotions SET status = 'stopped_confirmed', stopped_at = now() WHERE project_id = t.project_id AND status = 'stop_requested';
  WHEN 'provider_retry' THEN
    SELECT * INTO t FROM pilot_takedowns WHERE id = p_id AND provider_status IN ('requested', 'failed');
    IF t.id IS NULL THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001'; END IF;
    n := t.provider_attempts + 1;
    UPDATE pilot_takedowns SET provider_attempts = n, provider_requested_at = now(),
      provider_status = CASE WHEN NOT pilot_flag('provider_fail') THEN 'requested' WHEN n >= 3 THEN 'escalated' ELSE 'failed' END,
      escalated_at = CASE WHEN pilot_flag('provider_fail') AND n >= 3 THEN now() END WHERE id = t.id;
  WHEN 'retry_notifications' THEN
    IF pilot_flag('notify_fail') THEN
      UPDATE pilot_notifications SET attempts = attempts + 1 WHERE status = 'failed';
    ELSE
      UPDATE pilot_notifications SET status = 'delivered', attempts = attempts + 1, delivered_at = now(), last_error = NULL WHERE status = 'failed';
    END IF;
  WHEN 'reset' THEN
    DELETE FROM pilot_businesses WHERE NOT fixture;
    DELETE FROM pilot_projects WHERE business_id IN (SELECT id FROM pilot_businesses WHERE fixture);
    DELETE FROM pilot_actors WHERE label = 'Tester acting as owner';
    DELETE FROM pilot_settings WHERE key <> 'enabled';
  ELSE RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001';
  END CASE;
  RETURN jsonb_build_object('ok', true);
END $$;

-- Only the entry points are callable. Helpers stay internal.
REVOKE ALL ON FUNCTION public.pilot_hash(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_hash(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_new_token() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_new_token() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_flag(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_flag(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_guard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_guard() TO service_role;
REVOKE ALL ON FUNCTION public.pilot_actor(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_actor(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_owner(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_owner(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_tester(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_tester(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_slug(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_slug(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_text_issue(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_text_issue(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_postal(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_postal(text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_postal_in_metro(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_postal_in_metro(text, text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_image_issue(bytea) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_image_issue(bytea) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_version_json(public.pilot_project_versions) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_version_json(public.pilot_project_versions) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_sync_public(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_sync_public(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_create_business(text, text, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_create_business(text, text, text, text[]) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_save_project(text, uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_save_project(text, uuid, jsonb, jsonb) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_attest(text, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_attest(text, uuid, jsonb) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_create_review_link(text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_create_review_link(text, uuid, integer) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_set_publish(text, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_set_publish(text, uuid, boolean) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_my_business(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_my_business(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_my_asset(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_my_asset(text, uuid) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_link(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_link(text, text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_review_state(public.pilot_links) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_review_state(public.pilot_links) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_review_open(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_review_open(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_review_decide(text, text, uuid[], boolean, boolean, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_review_decide(text, text, uuid[], boolean, boolean, text, text, boolean) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_do_withdraw(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_do_withdraw(uuid, text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_takedown_json(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_takedown_json(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.pilot_revoke_open(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_revoke_open(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_revoke(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_revoke(text, text, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_owner_withdraw(text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_owner_withdraw(text, uuid, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_public_list(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_public_list(text, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_public_project(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_public_project(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_public_asset(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_public_asset(uuid) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_public_business(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_public_business(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_submit_request(text, text, text, text, text, text, text, text, boolean, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_submit_request(text, text, text, text, text, text, text, text, boolean, uuid, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_inbox(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_inbox(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_request_update(text, uuid, text, text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_request_update(text, uuid, text, text, date) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_tester_state(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_tester_state(text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pilot_tester_act(text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_tester_act(text, text, uuid, text) TO anon, authenticated, service_role;
