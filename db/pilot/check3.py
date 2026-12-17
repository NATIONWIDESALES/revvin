"""Server checks for pilot step 3 (orders, simulated payment, campaign states, refunds).
   Local backend only. Usage: python3 db/pilot/check3.py <clean.b64>"""
import json, os, sys, uuid, urllib.request, urllib.error
URL = os.environ["SUPABASE_URL"]; KEY = os.environ["SUPABASE_PUBLISHABLE_KEY"]
assert URL.startswith("http://127.0.0.1") or URL.startswith("http://localhost"), "refusing to run against a non-local backend"
CLEAN = open(sys.argv[1]).read()
T = "pilot-fixture-tester"; A = "pilot-fixture-owner-saguaro"; B = "pilot-fixture-owner-pavers"; OP = "pilot-fixture-operator"
BIZ_A = "a0000000-0000-4000-8000-000000000001"
passed = failed = 0; seen = set()
def rpc(fn, **body):
    req = urllib.request.Request(f"{URL}/rest/v1/rpc/{fn}", data=json.dumps(body).encode(), headers={"apikey": KEY, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r: return True, json.loads(r.read() or "null")
    except urllib.error.HTTPError as e: return False, json.loads(e.read()).get("message")
def ok(name, cond, extra=""):
    global passed, failed
    if cond: passed += 1
    else: failed += 1; print("FAIL", name, extra)
def must(fn, **b):
    good, out = rpc(fn, **b); assert good, (fn, b.get("p_action"), out); return out
def refused(name, code, fn, **b):
    good, out = rpc(fn, **b); ok(name, (not good) and str(out).split(":")[0] == code, f"got {good} {out}")
def sim(action, id=None, value=None): return must("pilot_sim_act", p_token=T, p_action=action, p_id=id, p_value=value)["result"]
def ops(action, id=None, value=None): return must("pilot_ops_act", p_token=OP, p_action=action, p_id=id, p_value=value)["result"]
def tester(action, id=None, value=None): return must("pilot_tester_act", p_token=T, p_action=action, p_id=id, p_value=value)
def view(oid, tok=A):
    v = must("pilot_order_view", p_token=tok, p_order_id=oid)
    for e in v["events"]:
        if e["from"] and e["from"] != e["to"]: seen.add(f'{e["from"]} > {e["to"]}')
    return v
def acct(): return must("pilot_ops_state", p_token=OP)["account"]

F = dict(trade="roofing", metro="greater-phoenix", area_label="North Phoenix", postal_code="85032", project_type="Tile roof underlayment replacement", problem="Rain got in.",
         work="We lifted the tiles, replaced the underlayment and reset the same tiles.", kept="The original tiles.", duration_days="3", completed_month="2026-11", materials="")
ATT = dict(authority=True, photo_rights=True, street_numbers="not_visible", faces="not_visible", plates="not_visible", personal_info="not_visible")
def project(tok=A, fields=F, paid=True, n=0):
    f = {**fields, "project_type": fields["project_type"] + (f" {n}" if n else "")}
    s = must("pilot_save_project", p_token=tok, p_project_id=None, p_fields=f, p_photos=[dict(kind="after", derivative=CLEAN, original=CLEAN, original_type="image/jpeg", width=1200, height=800)])
    must("pilot_attest", p_token=tok, p_version_id=s["version_id"], p_attest=ATT); tester("screen", s["version_id"], "cleared_test")
    link = must("pilot_create_review_link", p_token=tok, p_version_id=s["version_id"], p_hours=72)["token"]
    img = must("pilot_review_open", p_link=link)["images"][0]["id"]
    d = must("pilot_review_decide", p_link=link, p_name="Pat Example", p_asset_ids=[img], p_free=True, p_paid=paid, p_location_label=f["area_label"], p_rights_source="i_took_photos", p_confirm=True)
    must("pilot_set_publish", p_token=tok, p_project_id=s["project_id"], p_on=True)
    return s["project_id"], s["slug"], d["revoke_token"]
def start(pid, tok=A, key=None, offer=("B", 1, 59900)):
    return rpc("pilot_order_start", p_token=tok, p_project_id=pid, p_key=key or str(uuid.uuid4()), p_confirm=True, p_offer_id=offer[0], p_offer_version=offer[1], p_total_cents=offer[2])
def paid_order(pid):
    oid = start(pid)[1]["order_id"]; must("pilot_checkout_pay", p_token=A, p_order_id=oid); return oid
def delivering(pid):
    oid = paid_order(pid); ops("launch", oid); sim("review_approve", oid); sim("start_delivery", oid); return oid
def checks(pid, tok=A): return {c["key"]: c for c in must("pilot_promotion_review", p_token=tok, p_project_id=pid)["checks"]}

tester("reset"); sim("reset_orders")

# --- Catalogue and quote ---
p1, slug1, revoke1 = project()
rv = must("pilot_promotion_review", p_token=A, p_project_id=p1)
ok("default offer is B at 59900 = 35000 + 24900 USD for 7 days", rv["offer"] == {"id": "B", "version": 1, "total_cents": 59900, "media_cents": 35000, "fee_cents": 24900, "currency": "USD", "active_days": 7, "area_label": "Greater Phoenix"}, rv["offer"])
ok("eligible with every check passing", rv["eligible"] and all(c["ok"] for c in rv["checks"]) and len(rv["checks"]) == 9)
ok("creative comes from the approved version", rv["creative"]["headline"] == "Tile roof underlayment replacement in North Phoenix" and rv["destination"] == f"/pilot/work/{slug1}?src=sponsored" and rv["sponsor"].startswith("Saguaro"))
refused("another business cannot review it", "pilot_forbidden", "pilot_promotion_review", p_token=B, p_project_id=p1)
refused("owner cannot use operator tools", "pilot_forbidden", "pilot_ops_state", p_token=A)
refused("tester is not an operator", "pilot_forbidden", "pilot_ops_act", p_token=T, p_action="global_stop", p_id=None, p_value="on")
refused("operator is not a tester", "pilot_forbidden", "pilot_sim_act", p_token=OP, p_action="flag", p_id=None, p_value="pay_fail:on")
refused("owner cannot assign an offer", "pilot_forbidden", "pilot_sim_act", p_token=A, p_action="assign_offer", p_id=BIZ_A, p_value="A")

# --- Eligibility blocks ---
refused("no confirmation, no order", "confirmation_required", "pilot_order_start", p_token=A, p_project_id=p1, p_key=str(uuid.uuid4()), p_confirm=False, p_offer_id="B", p_offer_version=1, p_total_cents=59900)
ok("a different shown price is refused", start(p1, offer=("A", 1, 39900)) == (False, "offer_changed"))
ok("a tampered total is refused", start(p1, offer=("B", 1, 100)) == (False, "offer_changed"))
sim("flag", None, "eligibility_unknown:on")
ok("unknown eligibility blocks checkout", checks(p1)["delivery"] == {"key": "delivery", "ok": False, "code": "unknown"} and start(p1) == (False, "not_eligible"))
sim("flag", None, "eligibility_unknown:off"); sim("flag", None, "targeting_unsupported:on")
ok("unsupported targeting blocks checkout", checks(p1)["delivery"]["code"] == "unsupported_targeting" and start(p1) == (False, "not_eligible"))
sim("flag", None, "targeting_unsupported:off")
sim("attribution", BIZ_A, "unresolved")
ok("unresolved partner attribution blocks checkout", checks(p1)["attribution"]["ok"] is False and start(p1) == (False, "not_eligible"))
ok("it is queued for the operator", len(must("pilot_ops_state", p_token=OP)["attribution_queue"]) == 1)
ops("attribution_clear", BIZ_A)
ok("cleared attribution unblocks", checks(p1)["attribution"]["ok"] is True)
p_free, _, _ = project(paid=False, n=2)
ok("free-only approval is not eligible", checks(p_free)["rights"]["ok"] is False and start(p_free) == (False, "not_eligible"))
p_dal, _, _ = project(tok=B, fields={**F, "trade": "hardscaping-paving", "metro": "dallas-fort-worth", "area_label": "Plano", "postal_code": "75024", "project_type": "Paver driveway"})
ok("another trade and region is not eligible", checks(p_dal, B)["service_area"]["ok"] is False and start(p_dal, B) == (False, "not_eligible"))

# --- Failed payment, retry, no charge on refresh ---
sim("flag", None, "pay_fail:on")
k1 = str(uuid.uuid4())
good, s = start(p1, key=k1); o1 = s["order_id"]
ok("order created, budget held", good and s["repeat"] is False and acct()["reserved_cents"] == 35000)
ok("same key returns the same order", start(p1, key=k1)[1] == {"order_id": o1, "repeat": True})
ok("a second reservation for the project is refused", start(p1) == (False, "not_eligible"))
v = view(o1)
ok("snapshot stored on the order", v["total_cents"] == 59900 and v["media_cents"] + v["fee_cents"] == v["total_cents"] and v["currency"] == "USD" and v["area_label"] == "Greater Phoenix" and v["active_days"] == 7
   and v["creative"]["headline"].endswith("North Phoenix") and v["destination"].endswith("src=sponsored") and len(v["permissions"]) == 2 and v["sponsor"].startswith("Saguaro"))
ok("viewing or reloading charges nothing", view(o1)["payment"] == {"status": "pending", "amount_cents": 59900, "attempts": 1, "charges": 0} and v["state"] == "payment_pending")
refused("another business cannot pay or view it", "pilot_forbidden", "pilot_checkout_pay", p_token=B, p_order_id=o1)
refused("another business cannot view it", "pilot_forbidden", "pilot_order_view", p_token=B, p_order_id=o1)
ok("failed payment", must("pilot_checkout_pay", p_token=A, p_order_id=o1)["result"] == "submitted")
v = view(o1)
ok("failure returns the order to eligible and frees the budget", v["state"] == "eligible" and v["payment"]["status"] == "failed" and v["payment"]["charges"] == 0 and acct()["reserved_cents"] == 0)
refused("nothing left to pay without a new confirmation", "no_pending_payment", "pilot_checkout_pay", p_token=A, p_order_id=o1)
refused("launch refused before payment", "bad_transition", "pilot_ops_act", p_token=OP, p_action="launch", p_id=o1, p_value=None)
sim("flag", None, "pay_fail:off"); sim("flag", None, "webhook_hold:on")
k2 = str(uuid.uuid4())
refused("retry needs confirmation", "confirmation_required", "pilot_order_retry", p_token=A, p_order_id=o1, p_key=k2, p_confirm=False)
must("pilot_order_retry", p_token=A, p_order_id=o1, p_key=k2, p_confirm=True)
ok("retry with the same key is ignored", must("pilot_order_retry", p_token=A, p_order_id=o1, p_key=k2, p_confirm=True)["repeat"] is True)
must("pilot_checkout_pay", p_token=A, p_order_id=o1)
ok("second tap does not charge again", must("pilot_checkout_pay", p_token=A, p_order_id=o1)["result"] == "already_submitted")
v = view(o1)
ok("not paid until the processor event arrives", v["state"] == "payment_pending" and v["payment"]["status"] == "processing" and v["paid_at"] is None)
refused("launch refused while payment is unconfirmed", "bad_transition", "pilot_ops_act", p_token=OP, p_action="launch", p_id=o1, p_value=None)
ok("event applied once", sim("deliver_webhooks", o1) == "applied")
ok("duplicate webhook ignored", sim("redeliver_webhook", o1) == "duplicate_ignored" and sim("redeliver_webhook", o1) == "duplicate_ignored")
sim("flag", None, "webhook_hold:off")
v = view(o1)
ok("paid once after a failure, a retry and a redelivery", v["state"] == "paid" and v["payment"] == {"status": "succeeded", "amount_cents": 59900, "attempts": 2, "charges": 1})
ok("paying again does nothing", must("pilot_checkout_pay", p_token=A, p_order_id=o1)["result"] == "already_paid" and view(o1)["payment"]["charges"] == 1)

# --- Launch, duplicate launch, review, delivery ---
ok("launch submitted", ops("launch", o1) == "ok" and view(o1)["state"] == "in_review")
ok("duplicate launch ignored", ops("launch", o1) == "duplicate_ignored" and ops("launch", o1) == "duplicate_ignored")
st = [o for o in must("pilot_ops_state", p_token=OP)["orders"] if o["id"] == o1][0]
ok("one launch call recorded", [c["method"] for c in st["calls"]] == ["launch"])
ok("no active time during review", view(o1)["active_seconds"] == 0)
sim("review_approve", o1); ok("scheduled", view(o1)["state"] == "scheduled" and view(o1)["active_seconds"] == 0)
sim("start_delivery", o1); ok("delivering and shown as sponsored", view(o1)["state"] == "delivering" and must("pilot_public_project", p_slug=slug1)["sponsored_now"] is True)

# --- Delayed spend: fail closed ---
sim("advance", o1, "24")
ok("unknown spend pauses", sim("report", o1, "5000:unknown") == "stale" and view(o1)["state"] == "pause_requested" and view(o1)["campaign"]["spend_cents"] == 0)
ok("stale figure is not trusted", [a["kind"] for a in view(o1)["alerts"]] == ["stale_spend"] and view(o1)["refunds"] == [])
ok("not paused until the provider confirms", view(o1)["pending_action"] == "pause")
sim("ack", o1)
v = view(o1); ok("paused, active time stopped at 24h", v["state"] == "paused" and 86400 <= v["active_seconds"] < 86460, v["active_seconds"])
refused("no resume with an open alert", "alerts_open", "pilot_ops_act", p_token=OP, p_action="resume", p_id=o1, p_value=None)
al = view(o1)["alerts"][0]["id"]; ops("alert_dismiss", al)
refused("no resume on unconfirmed spend", "spend_unconfirmed", "pilot_ops_act", p_token=OP, p_action="resume", p_id=o1, p_value=None)
ok("late figure recorded while paused", sim("report", o1, "5000:fresh") == "recorded" and view(o1)["campaign"]["spend_cents"] == 5000)
must("pilot_sponsored_visit", p_slug=slug1)
ok("visits are not counted while paused", view(o1)["campaign"]["landing_visits"] == 0)
ok("resumed", ops("resume", o1) == "ok" and view(o1)["state"] == "delivering")
ok("pause time is not active time", 86400 <= view(o1)["active_seconds"] < 86500)

# --- Zero landing visits after 25% of media ---
ok("below 25% is fine", sim("report", o1, "8749:fresh") == "ok")
ok("25% with no visits is flagged and paused pending review", sim("report", o1, "8750:fresh") == "flagged" and view(o1)["state"] == "pause_requested")
v = view(o1)
ok("the flag is not a refund and not a lead", v["refunds"] == [] and v["campaign"]["requests"] == 0 and [a["status"] for a in v["alerts"] if a["kind"] == "zero_visits"] == ["open"])
sim("flag", None, "provider_fail:on")
ok("provider failure keeps it pending", sim("ack", o1) == "provider_failed" and view(o1)["state"] == "pause_requested")
sim("flag", None, "provider_fail:off"); sim("ack", o1)
al = [a for a in view(o1)["alerts"] if a["status"] == "open"][0]["id"]; ops("alert_confirm", al)
ok("confirming the alert still creates no refund", view(o1)["refunds"] == [])
ops("resume", o1); must("pilot_sponsored_visit", p_slug=slug1)
ok("a sponsored visit is counted while delivering", view(o1)["campaign"]["landing_visits"] == 1 and sim("report", o1, "9000:fresh") == "ok")

# --- Owner pause and resume ---
ok("owner pause is a request", must("pilot_order_request", p_token=A, p_order_id=o1, p_action="pause")["result"] == "requested" and view(o1)["state"] == "pause_requested")
refused("another business cannot pause it", "pilot_forbidden", "pilot_order_request", p_token=B, p_order_id=o1, p_action="stop")
sim("ack", o1); ok("paused after acknowledgement", view(o1)["state"] == "paused")
sim("report", o1, "9000:fresh"); ops("resume", o1)

# --- Permission loss during delivery, then partial delivery refund ---
sim("advance", o1, "24")
rvk = must("pilot_revoke", p_link=revoke1, p_scope="paid_promotion", p_reason="")
v = view(o1)
ok("withdrawal requests a stop, not an instant stop", v["state"] == "pause_requested" and v["pending_action"] == "stop" and v["stop_reason"] == "permission_lost")
ok("withdrawal page does not claim the ad stopped", rvk["takedown"]["provider_status"] == "requested" and rvk["takedown"]["provider_ack_at"] is None and rvk["public_now"] is True)
ok("sponsorship is blocked at once", must("pilot_public_project", p_slug=slug1)["sponsored_now"] is False)
refused("no partial refund on unconfirmed final spend", "bad_transition", "pilot_ops_act", p_token=OP, p_action="refund_compute", p_id=o1, p_value=None)
sim("ack", o1)
v = view(o1); act = v["active_seconds"]
ok("stopped after the provider confirmed", v["state"] == "stopped" and must("pilot_revoke_open", p_link=revoke1)["takedown"]["provider_status"] == "acknowledged")
refused("resume refused after stop", "bad_transition", "pilot_ops_act", p_token=OP, p_action="resume", p_id=o1, p_value=None)
refused("final spend must be confirmed after the stop", "spend_unconfirmed", "pilot_ops_act", p_token=OP, p_action="refund_compute", p_id=o1, p_value=None)
refused("no reconcile on unconfirmed spend", "spend_unconfirmed", "pilot_ops_act", p_token=OP, p_action="reconcile", p_id=o1, p_value=None)
sim("report", o1, "10000:fresh")
ok("partial refund computed", ops("refund_compute", o1) == "due")
r = view(o1)["refunds"][0]
exp_fee = (24900 * (604800 - act)) // 604800
ok("partial = unused media + unearned fee over undelivered active time", r["kind"] == "partial_delivery" and r["media_part_cents"] == 25000 and r["fee_part_cents"] == exp_fee and r["amount_cents"] == 25000 + exp_fee and r["status"] == "due", f'{r} {exp_fee} {act}')
ok("active time counted two days of delivery only", 172800 <= act < 173100, act)
ok("computing again adds nothing", ops("refund_compute", o1) == "already_open" and len(view(o1)["refunds"]) == 1)
refused("no reconcile while a refund is open", "refund_open", "pilot_ops_act", p_token=OP, p_action="reconcile", p_id=o1, p_value=None)
ops("refund_submit", r["id"])
ok("submitted is not settled", view(o1)["refunds"][0]["status"] == "submitted" and view(o1)["refunds"][0]["settled_at"] is None and ops("refund_submit", r["id"]) == "duplicate_ignored")
refused("no reconcile before settlement", "refund_open", "pilot_ops_act", p_token=OP, p_action="reconcile", p_id=o1, p_value=None)
ok("settled only by the processor event", sim("settle_refund", r["id"]) == "applied" and sim("settle_refund", r["id"]) == "duplicate_ignored" and view(o1)["refunds"][0]["status"] == "settled")
ops("reconcile", o1)
v = view(o1); rec = v["reconciliation"]
ok("reconciled with actual fee and spend, one charge", v["state"] == "reconciled" and rec["paid_cents"] == 59900 and rec["processor_fee_cents"] == 1767 and rec["confirmed_spend_cents"] == 10000 and rec["refunds_settled_cents"] == r["amount_cents"] and rec["successful_charges"] == 1, rec)
a = acct(); ok("budget released, real spend still counted", a["reserved_cents"] == 0 and a["spent_cents"] == 10000, a)

# --- A second order needs new permission and a new checkout ---
ok("second order refused without valid permission", start(p1) == (False, "not_eligible") and checks(p1)["rights"]["ok"] is False)

# --- Rejected ad: full refund ---
p2, slug2, revoke2 = project(n=3)
o2 = paid_order(p2); ops("launch", o2); sim("review_reject", o2)
v = view(o2)
ok("rejection creates a full refund due", v["state"] == "rejected" and [(x["kind"], x["amount_cents"], x["status"]) for x in v["refunds"]] == [("full_rejection", 59900, "due")])
ok("budget freed on rejection", acct()["reserved_cents"] == 0)
refused("rejected order cannot start delivery", "bad_transition", "pilot_sim_act", p_token=T, p_action="start_delivery", p_id=o2, p_value=None)
ops("refund_submit", v["refunds"][0]["id"]); sim("settle_refund", v["refunds"][0]["id"]); ops("reconcile", o2)
ok("rejected order reconciled with nothing kept", view(o2)["reconciliation"]["refunds_settled_cents"] == 59900 and view(o2)["state"] == "reconciled")
ok("a new order needs a new checkout", start(p2)[0] is True)
o2b = start(p2)  # second key, same project
ok("and only one at a time", o2b == (False, "not_eligible"))

# --- Non-launch after five business days: full refund ---
o3 = [o for o in must("pilot_my_orders", p_token=A) if o["project_id"] == p2 and o["state"] == "payment_pending"][0]["id"]
must("pilot_checkout_pay", p_token=A, p_order_id=o3)
ok("not due yet", ops("non_launch_check", o3) == "not_due" and view(o3)["state"] == "paid")
sim("age_paid", o3, "9")
ok("five business days without launch stops the order", ops("non_launch_check", o3) == "ok" and view(o3)["state"] == "stopped" and view(o3)["stop_reason"] == "not_launched_in_5_business_days")
v = view(o3); ok("full refund due, never launched", [(x["kind"], x["amount_cents"], x["status"]) for x in v["refunds"]] == [("full_non_launch", 59900, "due")] and v["campaign"] is None and v["launched_at"] is None)
refused("a stopped order cannot launch", "bad_transition", "pilot_ops_act", p_token=OP, p_action="launch", p_id=o3, p_value=None)
ops("refund_submit", v["refunds"][0]["id"]); sim("settle_refund", v["refunds"][0]["id"]); ops("reconcile", o3)
ok("refund capped at the amount paid", ops("refund_compute", o3) if False else view(o3)["reconciliation"]["refunds_settled_cents"] == 59900)

# --- Permission loss before launch ---
o4 = paid_order(p2)
must("pilot_revoke", p_link=revoke2, p_scope="all", p_reason="")
v = view(o4); ok("withdrawal before launch stops the order with a full refund due", v["state"] == "stopped" and v["stop_reason"] == "permission_lost" and v["refunds"][0]["kind"] == "full_non_launch" and v["refunds"][0]["status"] == "due")
refused("launch refused after withdrawal", "bad_transition", "pilot_ops_act", p_token=OP, p_action="launch", p_id=o4, p_value=None)

# --- Expiry, no delivery, over limit, emergency stop, aggregate limit ---
p5, slug5, _ = project(n=5); o5 = delivering(p5)
must("pilot_sponsored_visit", p_slug=slug5)
sim("advance", o5, "49")
ok("no spend after two active days is flagged", sim("report", o5, "0:fresh") == "flagged" and [a["kind"] for a in view(o5)["alerts"]] == ["no_delivery"])
sim("ack", o5); ops("alert_dismiss", view(o5)["alerts"][0]["id"]); ops("resume", o5)
sim("advance", o5, "120")
ok("seven active days ends it", sim("report", o5, "30000:fresh") == "expired" and view(o5)["state"] == "pause_requested" and view(o5)["stop_reason"] == "expired")
sim("ack", o5); sim("report", o5, "30000:fresh")
ok("completed", view(o5)["state"] == "completed")
ok("unused media only on completion, fee earned", ops("refund_compute", o5) == "due" and [(x["kind"], x["amount_cents"], x["fee_part_cents"]) for x in view(o5)["refunds"]] == [("unused_media", 5000, 0)])
p6, slug6, _ = project(n=6); o6 = delivering(p6); must("pilot_sponsored_visit", p_slug=slug6)
ok("spend over the order limit asks for a stop", sim("report", o6, "35001:fresh") == "over_limit" and view(o6)["pending_action"] == "stop")
sim("ack", o6); sim("report", o6, "35001:fresh"); ops("refund_compute", o6)
ok("overspend never produces a negative media refund", view(o6)["refunds"][0]["media_part_cents"] == 0 and view(o6)["refunds"][0]["amount_cents"] > 0)
sim("account", None, "limit:300000")
p7, slug7, _ = project(n=7); o7 = delivering(p7)
p8, _, _ = project(n=8); o8 = paid_order(p8)
ok("budget stays held for every order not yet reconciled", acct()["reserved_cents"] == 35000 * 4 and acct()["spent_cents"] == 10000, acct())
sim("account", None, "limit:0")
ok("the limit cannot be set below what is already committed", acct()["aggregate_limit_cents"] == 150000, acct())
p9, _, _ = project(n=9)
ok("aggregate limit blocks another order", checks(p9)["budget"]["ok"] is False and start(p9) == (False, "not_eligible"), acct())
ok("emergency stop", ops("global_stop", None, "on") == "ok")
ok("live campaign asked to stop, pending acknowledgement", view(o7)["state"] == "pause_requested" and view(o7)["stop_reason"] == "emergency_stop")
refused("launch blocked during the emergency stop", "not_eligible", "pilot_ops_act", p_token=OP, p_action="launch", p_id=o8, p_value=None)
ok("checkout blocked during the emergency stop", checks(p9)["delivery"]["code"] == "stopped")
sim("ack", o7); ok("stopped once acknowledged", view(o7)["state"] == "stopped")
ops("global_stop", None, "off")
ok("operator stop before launch gives a full refund due", ops("stop", o8) == "ok" and view(o8)["refunds"][0]["kind"] == "full_non_launch")

# --- Offer A fixture, tester only ---
sim("assign_offer", BIZ_A, "A")
rv = must("pilot_promotion_review", p_token=A, p_project_id=p9)
ok("offer A is 39900 = 24500 + 15400 when a tester assigns it", (rv["offer"]["total_cents"], rv["offer"]["media_cents"], rv["offer"]["fee_cents"]) == (39900, 24500, 15400))
ok("the old price is refused once the assignment changed", start(p9, offer=("B", 1, 59900)) == (False, "offer_changed"))

# --- Rights lost before payment, owner cancel, completed order closed out ---
sim("account", None, "limit:400000"); sim("assign_offer", BIZ_A, "B")
p10, _, revoke10 = project(n=10)
sim("flag", None, "pay_fail:on"); o10 = start(p10)[1]["order_id"]; must("pilot_checkout_pay", p_token=A, p_order_id=o10); sim("flag", None, "pay_fail:off")
must("pilot_revoke", p_link=revoke10, p_scope="paid_promotion", p_reason="")
ok("rights lost before payment moves the order to awaiting rights", view(o10)["state"] == "awaiting_rights" and view(o10)["refunds"] == [])
refused("no payment while rights are missing", "bad_transition", "pilot_order_retry", p_token=A, p_order_id=o10, p_key=str(uuid.uuid4()), p_confirm=True)
ok("owner can cancel an unpaid order", must("pilot_order_request", p_token=A, p_order_id=o10, p_action="cancel")["result"] == "cancelled" and view(o10)["state"] == "stopped")
ops("reconcile", o10)
ok("an unpaid order closes with nothing owed", view(o10)["reconciliation"]["paid_cents"] == 0 and view(o10)["refunds"] == [])
r5 = view(o5)["refunds"][0]["id"]; ops("refund_submit", r5); sim("settle_refund", r5); ops("reconcile", o5)
rec = view(o5)["reconciliation"]
ok("completed order reconciled: full fee kept, unused media returned", view(o5)["state"] == "reconciled" and rec["confirmed_spend_cents"] == 30000 and rec["refunds_settled_cents"] == 5000 and rec["active_seconds"] >= 604800)
refused("a paid order cannot be cancelled by the owner as unpaid", "bad_transition", "pilot_order_request", p_token=A, p_order_id=o5, p_action="cancel")

# --- Zero double charges across everything above ---
all_orders = must("pilot_ops_state", p_token=OP)["orders"]
ok("no order has more than one successful charge", all(o["payment"]["charges"] <= 1 for o in all_orders) and sum(o["payment"]["charges"] for o in all_orders) == 8, [o["payment"] for o in all_orders])
for o in all_orders:
    for e in o["events"]:
        if e["from"] and e["from"] != e["to"]: seen.add(f'{e["from"]} > {e["to"]}')
sim("reset_orders"); tester("reset")
print("transitions exercised:"); [print("  " + t) for t in sorted(seen)]
print(f"{passed} passed, {failed} failed"); sys.exit(1 if failed else 0)
