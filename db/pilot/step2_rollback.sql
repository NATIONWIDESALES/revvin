-- Review only. Not applied automatically. Removes everything pilot step 2 added.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'pilot\_%' LOOP
    EXECUTE format('DROP FUNCTION %s CASCADE', r.sig);
  END LOOP;
END $$;
DROP TABLE IF EXISTS public.pilot_notifications, public.pilot_request_events, public.pilot_requests, public.pilot_takedowns, public.pilot_promotions,
  public.pilot_public_assets, public.pilot_public_projects, public.pilot_permission_events, public.pilot_permissions, public.pilot_links,
  public.pilot_assets, public.pilot_project_versions, public.pilot_projects, public.pilot_actors, public.pilot_businesses, public.pilot_settings CASCADE;
