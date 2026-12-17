-- REVVIN pilot, step 3 corrections found by db/pilot/check3.py. Function bodies only; no table changes.

CREATE OR REPLACE FUNCTION public.pilot_checkout_pay(p_token text, p_order_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token); o pilot_orders; pay pilot_payments; ev text; v_outcome text;
BEGIN
  SELECT * INTO o FROM pilot_orders WHERE id = p_order_id AND business_id = biz FOR UPDATE;
  IF o.id IS NULL THEN RAISE EXCEPTION 'pilot_forbidden' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO pay FROM pilot_payments WHERE order_id = o.id AND status = 'pending';
  IF pay.id IS NULL THEN
    IF EXISTS (SELECT 1 FROM pilot_payments WHERE order_id = o.id AND status = 'succeeded') THEN RETURN jsonb_build_object('result', 'already_paid'); END IF;
    RAISE EXCEPTION 'no_pending_payment' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM pilot_sim_charges WHERE payment_id = pay.id) THEN RETURN jsonb_build_object('result', 'already_submitted'); END IF;
  v_outcome := CASE WHEN pilot_flag('pay_fail') THEN 'failed' ELSE 'succeeded' END;
  INSERT INTO pilot_sim_charges (payment_id, outcome, amount_cents, fee_cents) VALUES (pay.id, v_outcome, pay.amount_cents, CASE WHEN v_outcome = 'succeeded' THEN round(pay.amount_cents * 0.029)::integer + 30 ELSE 0 END);
  ev := 'evt_' || replace(gen_random_uuid()::text, '-', '');
  INSERT INTO pilot_payment_events (event_id, payment_id, type, amount_cents, fee_cents)
    SELECT ev, pay.id, 'payment.' || v_outcome, c.amount_cents, c.fee_cents FROM pilot_sim_charges c WHERE c.payment_id = pay.id;
  IF NOT pilot_flag('webhook_hold') THEN PERFORM pilot_payment_event_deliver(ev); END IF;
  RETURN jsonb_build_object('result', 'submitted');
END $$;

CREATE OR REPLACE FUNCTION public.pilot_order_request(p_token text, p_order_id uuid, p_action text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
    res := pilot_order_ask(o.id, p_action, CASE WHEN p_action = 'pause' THEN 'paused_by_owner' ELSE 'stopped_by_owner' END, 'owner');
    IF res = 'not_applicable' THEN RAISE EXCEPTION 'bad_transition' USING ERRCODE = 'P0001'; END IF;
    RETURN jsonb_build_object('result', res);
  END IF;
  RAISE EXCEPTION 'invalid_input' USING ERRCODE = 'P0001';
END $$;
