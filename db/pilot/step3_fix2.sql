-- REVVIN pilot, step 3 correction: a settled refund is counted against what is owed, so reconciling never raises a second refund.
CREATE OR REPLACE FUNCTION public.pilot_refund_due(p_order uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
  -- What is owed in total for this order, never more than was paid, less what the ledger already holds.
  amt := least(media + fee, paid) - prior;
  IF amt <= 0 THEN RETURN NULL; END IF;
  INSERT INTO pilot_refunds (order_id, kind, amount_cents, media_part_cents, fee_part_cents, status, basis)
    VALUES (o.id, k, amt, media, fee, 'due', jsonb_build_object('paid_cents', paid, 'prior_refunds_cents', prior, 'confirmed_spend_cents', c.spend_cents, 'active_seconds', o.active_seconds, 'active_seconds_bought', o.active_days * 86400))
    RETURNING id INTO rid;
  INSERT INTO pilot_order_events (order_id, from_state, to_state, kind, actor, note) VALUES (o.id, o.state, o.state, 'refund_due', 'system', k || ' ' || amt);
  RETURN rid;
END $$;
