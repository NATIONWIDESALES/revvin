-- Example data for drafts. Pilot fixtures only: fictional businesses and test actors.
-- The pilot's server functions refuse to run without the 'enabled' row below,
-- and this file is never applied to the live app.
INSERT INTO public.pilot_settings (key, value) VALUES ('enabled', 'true'::jsonb);

INSERT INTO public.pilot_businesses (id, slug, name, trade, metro, service_areas, identity_status, identity_checked_at, fixture) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'saguaro-sample-roofing', 'Saguaro Sample Roofing (fictional)', 'roofing', 'greater-phoenix', ARRAY['North Phoenix', 'Scottsdale', 'Glendale'], 'verified_test', now(), true),
  ('a0000000-0000-4000-8000-000000000002', 'example-pavers-of-plano', 'Example Pavers of Plano (fictional)', 'hardscaping-paving', 'dallas-fort-worth', ARRAY['Plano', 'Frisco', 'McKinney'], 'verified_test', now(), true);

INSERT INTO public.pilot_actors (role, business_id, label, token_hash) VALUES
  ('tester', NULL, 'Pilot tester', encode(sha256(convert_to('pilot-fixture-tester', 'UTF8')), 'hex')),
  ('owner', 'a0000000-0000-4000-8000-000000000001', 'Owner of Saguaro Sample Roofing', encode(sha256(convert_to('pilot-fixture-owner-saguaro', 'UTF8')), 'hex')),
  ('owner', 'a0000000-0000-4000-8000-000000000002', 'Owner of Example Pavers of Plano', encode(sha256(convert_to('pilot-fixture-owner-pavers', 'UTF8')), 'hex'));

-- Step 3 fixtures: the operator test role and the simulated ad account with its total spend cap.
INSERT INTO public.pilot_actors (role, business_id, label, token_hash) VALUES
  ('operator', NULL, 'Pilot operator', encode(sha256(convert_to('pilot-fixture-operator', 'UTF8')), 'hex'));
INSERT INTO public.pilot_ad_account (id, eligible, aggregate_limit_cents) VALUES (1, true, 105000);
