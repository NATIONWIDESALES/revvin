"""Server checks for pilot step 4 (results, valid requests, step tracking, reminders, pilot report).
   Local backend only. Usage: python3 db/pilot/check4.py <clean.b64>"""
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


def rsim(action, id=None, value=None): return must("pilot_report_sim", p_token=T, p_action=action, p_id=id, p_value=value)["result"]
def ract(action, id=None, value=None): return must("pilot_report_act", p_token=OP, p_action=action, p_id=id, p_value=value)["result"]
def results(oid, tok=A): return must("pilot_results", p_token=tok, p_order_id=oid)
def report(scope="test"): return must("pilot_report", p_token=OP, p_scope=scope)
def ask(slug, value, source="sponsored", key=None):
    return rpc("pilot_submit_request", p_slug=slug, p_source=source, p_name="Sam Sample", p_postal="85032", p_work="A tile roof with worn underlayment, about the same size.", p_timeframe="within_month",
               p_method="email", p_value=value, p_authorized=True, p_key=key or str(uuid.uuid4()), p_trap="")
def inbox(tok=A): return must("pilot_inbox", p_token=tok)
def rid(ref): return next(r["id"] for r in inbox() if r["reference"] == ref)
def qualify(request_id, reach=True, dm=True, svc=True, existing=False, two=True, tok=A):
    return rpc("pilot_request_qualify", p_token=tok, p_request_id=request_id, p_reachable=reach, p_decision_maker=dm, p_service_match=svc, p_existing_open=existing, p_two_way=two)
def ev(visitor, audience, name, source=None, slug=None, reason=None):
    return rpc("pilot_event_record", p_visitor=visitor, p_audience=audience, p_name=name, p_source=source, p_slug=slug, p_exit_reason=reason)
def finish(oid):
    """Runs a delivering order to closed and reconciled, the way the guided test does."""
    for _ in range(12):
        v = view(oid)
        if v["state"] == "reconciled": return v
        if v["state"] == "delivering": sim("advance", oid, "168"); sim("report", oid, "31000:fresh")
        elif v["state"] == "pause_requested": sim("ack", oid); rpc("pilot_sim_act", p_token=T, p_action="report", p_id=oid, p_value=f'{v["campaign"]["spend_cents"]}:fresh')
        else:
            r = next((x for x in v["refunds"] if x["status"] != "settled"), None)
            if r and r["status"] == "due": ops("refund_submit", r["id"])
            elif r: sim("settle_refund", r["id"])
            elif not v["refunds"] and ops("refund_compute", oid) == "due": pass
            else: ops("reconcile", oid)
    raise AssertionError(view(oid)["state"])

tester("reset"); sim("reset_orders"); rsim("reset_reports"); sim("account", None, "limit:400000")

# --- Results before anything ran ---
p1, slug1, _ = project()
o1 = paid_order(p1)
r = results(o1)
ok("paid but not started: nothing is filled in", r["delivery_started_at"] is None and r["landing_visits"] is None and r["impressions"] is None and r["spend_cents"] is None and r["phone_reveals"] is None and r["paid"]["forms"] == 0)
ok("price snapshot on the results", (r["total_cents"], r["media_cents"], r["fee_cents"], r["paid_cents"], r["net_cents"], r["credits_cents"]) == (59900, 35000, 24900, 59900, 59900, 0))
ok("labelled as a sample and a simulation", r["sample"] is True and r["simulated"] is True)
refused("another business cannot read the results", "pilot_forbidden", "pilot_results", p_token=B, p_order_id=o1)
refused("the tester role cannot read a business's results", "pilot_forbidden", "pilot_results", p_token=T, p_order_id=o1)
ok("a sponsored request before delivery is not counted for the ad", ask(slug1, "early@example.com")[0] and results(o1)["paid"]["forms"] == 0)
ops("launch", o1); sim("review_approve", o1); sim("start_delivery", o1)
must("pilot_sponsored_visit", p_slug=slug1)
r = results(o1)
ok("delivering: one visit, impressions and spend still unknown", r["delivery_started_at"] and r["landing_visits"] == 1 and r["impressions"] is None and r["spend_cents"] is None)

# --- Valid requests ---
g1, a1 = ask(slug1, "one@example.com"); id1 = rid(a1["reference"])
r = results(o1)["paid"]
ok("a new request is a form, not yet valid", (r["forms"], r["valid"], r["unreviewed"], r["two_way_unknown"]) == (1, 0, 1, 1), r)
refused("another business cannot qualify it", "pilot_forbidden", "pilot_request_qualify", p_token=B, p_request_id=id1, p_reachable=True, p_decision_maker=True, p_service_match=True, p_existing_open=False, p_two_way=True)
ok("an unanswered question leaves it unreviewed", qualify(id1, dm=None)[1]["counts_as"] == "unreviewed")
ok("all yes makes it valid", qualify(id1)[1] == {"validity": "valid", "counts_as": "valid"})
r = results(o1)["paid"]
ok("valid and two-way counted", (r["valid"], r["unreviewed"], r["two_way"]) == (1, 0, 1), r)
_, a2 = ask(slug1, "one@example.com"); id2 = rid(a2["reference"])
ok("the same contact again cannot be made valid", qualify(id2)[1]["counts_as"] == "duplicate_30d")
r = results(o1)["paid"]
ok("repeat within 30 days excluded, valid unchanged", (r["forms"], r["valid"], r["duplicate_30d"]) == (2, 1, 1), r)
_, a3 = ask(slug1, "three@example.com"); id3 = rid(a3["reference"])
ok("not reachable is recorded as unanswered", qualify(id3, reach=False, two=False)[1]["counts_as"] == "unanswered" and results(o1)["paid"]["unanswered"] == 1)
_, a4 = ask(slug1, "four@example.com"); id4 = rid(a4["reference"])
ok("an existing open opportunity is excluded", qualify(id4, existing=True)[1]["counts_as"] == "existing_opportunity")
_, a5 = ask(slug1, "five@example.com"); id5 = rid(a5["reference"])
qualify(id5); must("pilot_request_update", p_token=A, p_request_id=id5, p_status="invalid", p_reason="Spam links", p_estimate_day=None)
ok("marked spam after being valid: excluded", results(o1)["paid"]["spam_or_invalid"] == 1 and results(o1)["paid"]["valid"] == 1)
_, a6 = ask(slug1, "six@example.com"); id6 = rid(a6["reference"])
ok("another trade asked about is excluded", qualify(id6, svc=False)[1]["counts_as"] == "other_service")
must("pilot_request_update", p_token=A, p_request_id=id1, p_status="estimate_issued", p_reason="", p_estimate_day=None)
r = results(o1)["paid"]
ok("estimate counted, no job won yet", (r["estimates"], r["won"], r["forms"]) == (1, 0, 6), r)
must("pilot_request_update", p_token=A, p_request_id=id1, p_status="won", p_reason="", p_estimate_day=None)
ok("won counted and the estimate stays", (results(o1)["paid"]["won"], results(o1)["paid"]["estimates"]) == (1, 1))

# --- Where requests came from ---
ok("a customer pass-on link is its own source", ask(slug1, "ref@example.com", source="referral")[0])
ask(slug1, "share@example.com", source="qr"); ask(slug1, "own@example.com", source="own_ad"); ask(slug1, "page@example.com", source="page")
by = {s["group"]: s for s in results(o1)["sources"]}
ok("five separate groups", list(by) == ["paid", "self_shared", "referral", "own_ad", "independent"])
ok("requests per group", [by[g]["requests"] for g in by] == [6, 1, 1, 1, 1] and by["paid"]["valid"] == 1 and by["referral"]["valid"] == 0, by)
V = str(uuid.uuid4())
ev(V, "homeowner", "landing", "share", slug1); ev(V, "homeowner", "landing", "share", slug1); ev(V, "homeowner", "landing", "referral", slug1)
by = {s["group"]: s for s in results(o1)["sources"]}
ok("page views by source, one per visitor per day", (by["self_shared"]["visits"], by["referral"]["visits"], by["paid"]["visits"]) == (1, 1, 1), by)

# --- Impressions, completion and exact numbers after the refund ---
refused("owner cannot report impressions", "pilot_forbidden", "pilot_report_sim", p_token=A, p_action="impressions", p_id=o1, p_value="4200")
rsim("impressions", o1, "4200")
ok("impressions shown once reported", results(o1)["impressions"] == 4200)
finish(o1)
r = results(o1)
ok("after the refund settled: paid 59900, refunded 4000, net 55900, spend 31000", (r["paid_cents"], r["refunds_settled_cents"], r["refunds_pending_cents"], r["net_cents"], r["spend_cents"], r["fee_cents"]) == (59900, 4000, 0, 55900, 31000, 24900), r)
ok("delivery dates and seven active days", r["delivery_ended_at"] and r["active_seconds"] >= 604800 and r["state"] == "reconciled")

# --- A promotion with no valid request, and a full refund ---
p2, slug2, _ = project(n=2)
o2 = delivering(p2); must("pilot_sponsored_visit", p_slug=slug2)
ok("no requests: zero forms and zero valid", (results(o2)["paid"]["forms"], results(o2)["paid"]["valid"]) == (0, 0))
p3, _, _ = project(n=3)
o3 = paid_order(p3); ops("stop", o3); finish(o3)
r = results(o3)
ok("never launched: full refund, net zero, nothing invented", (r["net_cents"], r["refunds_settled_cents"], r["spend_cents"], r["landing_visits"], r["delivery_started_at"]) == (0, 59900, None, None, None), r)

# --- Reminders: internal, never sent ---
rem = [m for m in report()["reminders"] if m["order_id"] == o1]
ok("five follow-ups after delivery ended", sorted(m["kind"] for m in rem) == ["outcome_30", "outcome_60", "outcome_7", "outcome_90", "reorder_45"], rem)
ok("none due and none sent", all(not m["due"] and not m["sent"] and m["done_at"] is None for m in rem))
ok("a paid order after delivery ended counts as a reorder inside the window", next(m for m in rem if m["kind"] == "reorder_45")["reordered"] is True)
ok("an order that never ran gets no follow-ups", not [m for m in report()["reminders"] if m["order_id"] == o3])
refused("a follow-up cannot be closed before it is due", "not_due", "pilot_report_act", p_token=OP, p_action="reminder_done", p_id=rem[0]["id"], p_value="recorded")
rsim("age_reminders", o1, "46")
rem = {m["kind"]: m for m in report()["reminders"] if m["order_id"] == o1}
ok("46 days on: 7, 30 and the reorder check are due", [k for k in rem if rem[k]["due"]] == ["outcome_7", "outcome_30", "reorder_45"], rem)
ok("no second order within 45 days", rem["reorder_45"]["reordered"] is False)
ok("closing a follow-up records an outcome", ract("reminder_done", rem["outcome_7"]["id"], "no_answer") == "ok" and {m["id"]: m for m in report()["reminders"]}[rem["outcome_7"]["id"]]["outcome"] == "no_answer")
refused("owner cannot act on the report", "pilot_forbidden", "pilot_report_act", p_token=A, p_action="cost_examples", p_id=None, p_value=None)

# --- Step tracking ---
f = report()["funnel"]
ok("server steps recorded once each", (f["business:saved_free"], f["business:approval_requested"], f["business:approved"], f["business:checkout_started"], f["business:paid"], f["business:delivered"], f["business:refunded"]) == (3, 3, 3, 3, 3, 2, 2), f)
ok("homeowner steps", (f["homeowner:request"], f["homeowner:valid_request"], f["homeowner:estimate"], f["homeowner:won"]) == (11, 1, 1, 1), f)
ok("a second paid order is a reorder", f.get("business:reordered") == 2)
sim("redeliver_webhook", o1)
ok("a confirmation sent again does not count a second payment", report()["funnel"]["business:paid"] == 3)
V2 = str(uuid.uuid4())
ok("visitor steps accepted", all(ev(V2, "business", n, "ad" if n == "landing" else None)[0] for n in ["landing", "landing", "draft_started", "usable_photo", "preview_viewed"]))
f = report()
ok("each visitor step counted once", (f["funnel"]["business:landing"], f["funnel"]["business:preview_viewed"], f["visitors"]) == (1, 1, {"ad": 1}), f["funnel"])
ok("typed text is refused as a step", ev(V2, "business", "sam@example.com") == (False, "invalid_input"))
ok("typed text is refused as a source", ev(V2, "business", "landing", "sam@example.com") == (False, "invalid_input"))
ok("a server step cannot be claimed by a browser", ev(V2, "business", "paid") == (False, "invalid_input"))
ok("an exit reason must be from the list", ev(V2, "business", "exit", None, None, "they said 555-0100") == (False, "invalid_input"))
ev(V2, "business", "exit", None, None, "price"); ev(V2, "business", "exit", None, None, "own_ads")
ok("one exit reason per visitor, the latest", report()["exits"] == {"own_ads": 1})

# --- Where a business came from, and a cohort with no purchase ---
nb = must("pilot_create_business", p_name="Check Roofing Co", p_trade="roofing", p_metro="greater-phoenix", p_service_areas=["Mesa"])
ok("a new business starts with an unknown source", next(b for b in report()["businesses"] if b["id"] == nb["business"]["id"])["cohort"] == "unknown")
ok("linked to its first visit", must("pilot_acquisition_link", p_token=nb["token"], p_visitor=V2)["source"] == "paid")
ok("the link is set once", must("pilot_acquisition_link", p_token=nb["token"], p_visitor=str(uuid.uuid4()))["source"] == "paid")
b = next(b for b in report()["businesses"] if b["id"] == nb["business"]["id"])
ok("cold cohort with no purchase", b["cohort"] == "cold" and b["orders"] == [] and b["fixture"] is False)
ract("assisted", nb["business"]["id"], "on")
ok("sales help moves it to the assisted cohort", next(b for b in report()["businesses"] if b["id"] == nb["business"]["id"])["cohort"] == "assisted")
refused("operator cannot set the source", "pilot_forbidden", "pilot_report_sim", p_token=OP, p_action="acq_source", p_id=BIZ_A, p_value="paid")

# --- Costs are entered or marked examples ---
ok("no costs until someone enters them", report()["costs"] == [])
ract("cost_examples"); ract("cost_examples")
c = report()["costs"]
ok("examples are marked and not doubled", len(c) == 7 and all(k["is_example"] for k in c) and sum(k["amount_cents"] or 0 for k in c if k["kind"] not in ("service_cost",)) == 7500)
ract("cost_add", None, "organic:sales_labour:1250")
ok("an entered cost is not an example", [k for k in report()["costs"] if not k["is_example"]][0]["amount_cents"] == 1250)
refused("a bad amount is refused", "invalid_amount", "pilot_report_act", p_token=OP, p_action="cost_add", p_id=None, p_value="cold:overhead:12.5")
refused("acquisition cost on repeat orders is refused", "invalid_input", "pilot_report_act", p_token=OP, p_action="cost_add", p_id=None, p_value="repeat:contractor_traffic:100")

# --- Report access and the live view ---
refused("owner cannot read the pilot report", "pilot_forbidden", "pilot_report", p_token=A, p_scope="test")
refused("tester cannot read the pilot report", "pilot_forbidden", "pilot_report", p_token=T, p_scope="test")
L = report("live")
ok("the live report holds no test records", L["businesses"] == [] and L["funnel"] == {} and L["costs"] == [] and L["reminders"] == [] and L["exits"] == {})
o = next(b for b in report()["businesses"] if b["id"] == BIZ_A)["orders"]
ok("report orders carry exact money", [(x["paid_cents"], x["refunds_settled_cents"], x["spend_cents"]) for x in o if x["id"] in (o1, o3)] == [(59900, 4000, 31000), (59900, 59900, 0)] and next(x for x in o if x["id"] == o1)["valid_requests"] == 1, o)
ok("unconfirmed spend stays unknown in the report", next(x for x in o if x["id"] == o2)["spend_cents"] is None)

sim("reset_orders"); tester("reset"); rsim("reset_reports")
ok("reset leaves nothing behind", report()["funnel"] == {} and report()["costs"] == [] and report()["reminders"] == [])
print(f"{passed} passed, {failed} failed"); sys.exit(1 if failed else 0)
