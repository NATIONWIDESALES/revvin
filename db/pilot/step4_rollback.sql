-- Review only. Not applied automatically. Removes what pilot step 4 added.
-- After running this, re-create pilot_submit_request and pilot_inbox from db/pilot/step2.sql.
DROP TRIGGER IF EXISTS pilot_events_version ON public.pilot_project_versions;
DROP TRIGGER IF EXISTS pilot_events_link ON public.pilot_links;
DROP TRIGGER IF EXISTS pilot_events_permission ON public.pilot_permissions;
DROP TRIGGER IF EXISTS pilot_events_order ON public.pilot_orders;
DROP TRIGGER IF EXISTS pilot_events_payment ON public.pilot_payments;
DROP TRIGGER IF EXISTS pilot_events_refund ON public.pilot_refunds;
DROP TRIGGER IF EXISTS pilot_events_request ON public.pilot_requests;
DROP FUNCTION IF EXISTS public.pilot_source_group(text), public.pilot_cohort(public.pilot_businesses), public.pilot_request_class(public.pilot_requests), public.pilot_request_order(public.pilot_requests), public.pilot_ev(text, text, uuid, uuid, uuid, text, text), public.pilot_trg_version(), public.pilot_trg_link(), public.pilot_trg_permission(), public.pilot_trg_order(), public.pilot_trg_payment(), public.pilot_trg_refund(), public.pilot_trg_request(), public.pilot_event_record(uuid, text, text, text, text, text), public.pilot_acquisition_link(text, uuid), public.pilot_request_qualify(text, uuid, boolean, boolean, boolean, boolean, boolean), public.pilot_results(text, uuid), public.pilot_report(text, text), public.pilot_report_act(text, text, uuid, text), public.pilot_report_sim(text, text, uuid, text) CASCADE;
DROP TABLE IF EXISTS public.pilot_events, public.pilot_reminders, public.pilot_cost_entries CASCADE;
ALTER TABLE public.pilot_businesses DROP COLUMN acq_source, DROP COLUMN acq_visitor, DROP COLUMN sales_assisted;
ALTER TABLE public.pilot_requests DROP COLUMN validity, DROP COLUMN validity_reason, DROP COLUMN validity_at, DROP COLUMN two_way;
ALTER TABLE public.pilot_campaigns DROP COLUMN impressions, DROP COLUMN impressions_at;
