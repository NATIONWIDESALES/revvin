-- Review only. Not applied automatically. Removes what pilot step 3 added and restores the step 2 functions it replaced.
-- After running this, re-create pilot_sync_public, pilot_do_withdraw and pilot_public_project from db/pilot/step2.sql.
DROP FUNCTION IF EXISTS public.pilot_sim_act(text, text, uuid, text), public.pilot_ops_act(text, text, uuid, text), public.pilot_ops_state(text), public.pilot_order_request(text, uuid, text),
  public.pilot_my_orders(text), public.pilot_order_view(text, uuid), public.pilot_order_json(uuid, boolean), public.pilot_sponsored_visit(text), public.pilot_campaign_poll(uuid),
  public.pilot_order_rights_check(uuid), public.pilot_alert(uuid, text, text), public.pilot_order_ask(uuid, text, text, text), public.pilot_refund_due(uuid), public.pilot_order_retry(text, uuid, uuid, boolean),
  public.pilot_checkout_pay(text, uuid), public.pilot_payment_event_deliver(text), public.pilot_order_start(text, uuid, uuid, boolean, text, integer, integer), public.pilot_promotion_review(text, uuid),
  public.pilot_checks_ok(jsonb), public.pilot_promo_checks(uuid, uuid, uuid), public.pilot_call(uuid, text, text, boolean), public.pilot_sim_set(uuid, text), public.pilot_sim_launch(uuid),
  public.pilot_sim_validate_creative(jsonb), public.pilot_sim_check_eligibility(), public.pilot_creative_for(uuid), public.pilot_offer_json(public.pilot_offers), public.pilot_offer_assigned(uuid),
  public.pilot_reserve(uuid, integer), public.pilot_release(uuid, integer), public.pilot_order_move(uuid, text, text, text, text), public.pilot_business_days(timestamptz, timestamptz),
  public.pilot_order_live_seconds(uuid), public.pilot_operator(text), public.pilot_sync_public_core(uuid) CASCADE;
DROP TABLE IF EXISTS public.pilot_alerts, public.pilot_provider_calls, public.pilot_sim_campaigns, public.pilot_campaigns, public.pilot_refunds, public.pilot_payment_events, public.pilot_sim_charges,
  public.pilot_payments, public.pilot_order_events, public.pilot_orders, public.pilot_ad_account, public.pilot_offer_assignments, public.pilot_offers CASCADE;
DELETE FROM public.pilot_actors WHERE role = 'operator';
ALTER TABLE public.pilot_actors DROP CONSTRAINT pilot_actors_role_check;
ALTER TABLE public.pilot_actors ADD CONSTRAINT pilot_actors_role_check CHECK (role IN ('owner', 'tester'));
ALTER TABLE public.pilot_businesses DROP COLUMN partner_attribution;
