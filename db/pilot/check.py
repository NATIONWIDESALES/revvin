"""Server checks for pilot step 2. Runs against the draft's own backend only:
   SUPABASE_URL must be a local address. Usage: python3 db/pilot/check.py <clean.b64> <exif.b64>"""
import json, os, sys, uuid, urllib.request, urllib.error, subprocess
URL = os.environ["SUPABASE_URL"]; KEY = os.environ["SUPABASE_PUBLISHABLE_KEY"]
assert URL.startswith("http://127.0.0.1") or URL.startswith("http://localhost"), "refusing to run against a non-local backend"
CLEAN = open(sys.argv[1]).read(); EXIF = open(sys.argv[2]).read()
T = "pilot-fixture-tester"; A = "pilot-fixture-owner-saguaro"; B = "pilot-fixture-owner-pavers"
passed = failed = 0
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
    good, out = rpc(fn, **b); assert good, (fn, out); return out
def refused(name, code, fn, **b):
    good, out = rpc(fn, **b); ok(name, (not good) and str(out).split(":")[0] == code, f"got {good} {out}")
def tester(action, id=None, value=None): return must("pilot_tester_act", p_token=T, p_action=action, p_id=id, p_value=value)
def table(name):
    req = urllib.request.Request(f"{URL}/rest/v1/{name}?select=*&limit=1", headers={"apikey": KEY})
    try: urllib.request.urlopen(req); return True
    except urllib.error.HTTPError: return False

tester("reset")
F = dict(trade="roofing", metro="greater-phoenix", area_label="North Phoenix", postal_code="85032", project_type="Tile roof underlayment replacement", problem="Rain got in.",
         work="We lifted the tiles, replaced the underlayment and reset the same tiles.", kept="The original tiles.", duration_days="3", completed_month="2026-11", materials="")
photo = lambda b64=CLEAN, kind="after": dict(kind=kind, derivative=b64, original=b64, original_type="image/jpeg", width=1200, height=800)

# Direct table access is closed to visitors.
for t in ["pilot_requests", "pilot_assets", "pilot_public_projects", "pilot_actors", "pilot_links", "pilot_permissions"]: ok(f"no direct read {t}", not table(t))
refused("helper not callable", "permission denied for function pilot_hash", "pilot_hash", p="x")
refused("unknown token", "pilot_forbidden", "pilot_my_business", p_token="nope")
refused("owner cannot use tester tools", "pilot_forbidden", "pilot_tester_state", p_token=A)
refused("tester is not an owner", "pilot_forbidden", "pilot_my_business", p_token=T)

# Input rules.
refused("street address refused", "street_address", "pilot_save_project", p_token=A, p_project_id=None, p_fields={**F, "work": "We reroofed 4821 East Cactus Road in three days."}, p_photos=[photo()])
refused("phone refused", "phone_number", "pilot_save_project", p_token=A, p_project_id=None, p_fields={**F, "kept": "Call 602 555 0142 for details."}, p_photos=[photo()])
refused("metadata refused", "image_has_metadata", "pilot_save_project", p_token=A, p_project_id=None, p_fields=F, p_photos=[photo(EXIF)])
refused("photo required", "photo_required", "pilot_save_project", p_token=A, p_project_id=None, p_fields=F, p_photos=[])
refused("zip outside region", "postal_outside_area", "pilot_save_project", p_token=A, p_project_id=None, p_fields={**F, "postal_code": "75024"}, p_photos=[photo()])
refused("bad zip", "invalid_postal", "pilot_save_project", p_token=A, p_project_id=None, p_fields={**F, "postal_code": "8503"}, p_photos=[photo()])
ok("canadian code accepted for vancouver", rpc("pilot_save_project", p_token=B, p_project_id=None, p_fields={**F, "metro": "metro-vancouver", "postal_code": "v5k 0a1"}, p_photos=[photo()])[0])

# A failed save stores nothing.
tester("setting", None, "fail_saves:on")
refused("failed save reported", "pilot_save_failed", "pilot_save_project", p_token=A, p_project_id=None, p_fields=F, p_photos=[photo()])
tester("setting", None, "fail_saves:off")
ok("failed save stored nothing", len(must("pilot_my_business", p_token=A)["projects"]) == 0)

# Business A: private until every step is done.
s = must("pilot_save_project", p_token=A, p_project_id=None, p_fields=F, p_photos=[photo()])
pa, va, slug = s["project_id"], s["version_id"], s["slug"]
ok("unchanged save keeps the version", must("pilot_save_project", p_token=A, p_project_id=pa, p_fields=F, p_photos=[dict(kind="after", keep=True)])["changed"] is False)
ok("private project is not public", must("pilot_public_project", p_slug=slug) is None)
refused("no link before confirmation", "attestation_required", "pilot_create_review_link", p_token=A, p_version_id=va, p_hours=72)
refused("cannot publish early", "not_ready_to_publish", "pilot_set_publish", p_token=A, p_project_id=pa, p_on=True)
ATT = dict(authority=True, photo_rights=True, street_numbers="not_visible", faces="not_visible", plates="not_visible", personal_info="not_visible")
refused("authority required", "authority_required", "pilot_attest", p_token=A, p_version_id=va, p_attest={**ATT, "authority": False})
ok("visible plate is rejected", must("pilot_attest", p_token=A, p_version_id=va, p_attest={**ATT, "plates": "visible"})["screening"] == "rejected")
refused("rejected version gets no link", "screening_required", "pilot_create_review_link", p_token=A, p_version_id=va, p_hours=72)
ok("clean answers wait in review, not cleared", must("pilot_attest", p_token=A, p_version_id=va, p_attest=ATT)["screening"] == "pending_review")
refused("pending review gets no link", "screening_required", "pilot_create_review_link", p_token=A, p_version_id=va, p_hours=72)

# Cross-business attempts by B on A's records.
refused("B cannot edit A's project", "pilot_forbidden", "pilot_save_project", p_token=B, p_project_id=pa, p_fields=F, p_photos=[photo()])
refused("B cannot confirm A's version", "pilot_forbidden", "pilot_attest", p_token=B, p_version_id=va, p_attest=ATT)
refused("B cannot make a link for A", "pilot_forbidden", "pilot_create_review_link", p_token=B, p_version_id=va, p_hours=72)
refused("B cannot publish A's project", "pilot_forbidden", "pilot_set_publish", p_token=B, p_project_id=pa, p_on=True)
refused("B cannot withdraw A's project", "pilot_forbidden", "pilot_owner_withdraw", p_token=B, p_project_id=pa, p_scope="all")
asset_a = must("pilot_my_business", p_token=A)["projects"][0]["latest"]["assets"][0]["id"]
refused("B cannot read A's private photo", "pilot_forbidden", "pilot_my_asset", p_token=B, p_asset_id=asset_a)
ok("private photo is not in the public list", must("pilot_public_asset", p_asset_id=asset_a) is None)
ok("B does not see A's projects", all(p["id"] != pa for p in must("pilot_my_business", p_token=B)["projects"]))

tester("screen", va, "cleared_test")
bid = "a0000000-0000-4000-8000-000000000001"
tester("identity", bid, "unverified")
refused("identity required", "identity_required", "pilot_create_review_link", p_token=A, p_version_id=va, p_hours=72)
tester("identity", bid, "verified_test")

# Review links: expiry, replacement, stale data.
l1 = must("pilot_create_review_link", p_token=A, p_version_id=va, p_hours=72)["token"]
o = must("pilot_review_open", p_link=l1)
ok("open link shows the content", o["state"] == "open" and o["content"]["work"] == F["work"] and len(o["images"]) == 1 and "postal_code" not in o["content"])
tester("expire_link", pa)
o = must("pilot_review_open", p_link=l1)
ok("expired link shows nothing", o == {"state": "expired"})
D = dict(p_name="Pat Example", p_asset_ids=[asset_a], p_free=True, p_paid=False, p_location_label="North Phoenix", p_rights_source="i_took_photos", p_confirm=True)
refused("expired link cannot approve", "link_expired", "pilot_review_decide", p_link=l1, **D)
l2 = must("pilot_create_review_link", p_token=A, p_version_id=va, p_hours=72)["token"]
l3 = must("pilot_create_review_link", p_token=A, p_version_id=va, p_hours=72)["token"]
ok("older link is replaced", must("pilot_review_open", p_link=l2) == {"state": "replaced"})
# An edit makes the open link stale.
s2 = must("pilot_save_project", p_token=A, p_project_id=pa, p_fields={**F, "work": F["work"] + " We also replaced two cracked tiles."}, p_photos=[dict(kind="after", keep=True)])
ok("edit creates a new version", s2["changed"] and s2["version_no"] == 2)
ok("link for the old version shows nothing", must("pilot_review_open", p_link=l3) == {"state": "replaced"})
refused("old link cannot approve the new text", "link_replaced", "pilot_review_decide", p_link=l3, **D)
v2 = s2["version_id"]
refused("new version needs confirmation again", "attestation_required", "pilot_create_review_link", p_token=A, p_version_id=v2, p_hours=72)
must("pilot_attest", p_token=A, p_version_id=v2, p_attest=ATT); tester("screen", v2, "cleared_test")
asset2 = must("pilot_my_business", p_token=A)["projects"][0]["latest"]["assets"][0]["id"]
l4 = must("pilot_create_review_link", p_token=A, p_version_id=v2, p_hours=72)["token"]
refused("scope required", "scope_required", "pilot_review_decide", p_link=l4, **{**D, "p_asset_ids": [asset2], "p_free": False})
refused("made-up location refused", "location_required", "pilot_review_decide", p_link=l4, **{**D, "p_asset_ids": [asset2], "p_location_label": "4821 E Cactus Rd"})
refused("main photo must be approved", "main_photo_required", "pilot_review_decide", p_link=l4, **{**D, "p_asset_ids": [asset_a]})
d = must("pilot_review_decide", p_link=l4, **{**D, "p_asset_ids": [asset2], "p_paid": True})
revoke = d["revoke_token"]
ok("used link shows nothing", must("pilot_review_open", p_link=l4) == {"state": "used"})
refused("used link cannot approve twice", "link_used", "pilot_review_decide", p_link=l4, **{**D, "p_asset_ids": [asset2]})
ok("approval alone does not publish", must("pilot_public_project", p_slug=slug) is None)
must("pilot_set_publish", p_token=A, p_project_id=pa, p_on=True)
pub = must("pilot_public_project", p_slug=slug)
ok("published with the approved text", pub and pub["work"].endswith("cracked tiles.") and pub["paid_ok"] is True and pub["area_label"] == "North Phoenix")
ok("public content has no private fields", "postal_code" not in pub and "screening" not in pub)
ok("public photo is served", bool(must("pilot_public_asset", p_asset_id=asset2)))
ok("listed for its area and trade", any(p["slug"] == slug for p in must("pilot_public_list", p_metro="greater-phoenix", p_trade="roofing")))
ok("not listed elsewhere", all(p["slug"] != slug for p in must("pilot_public_list", p_metro="dallas-fort-worth", p_trade="")))
ok("business page is public", must("pilot_public_business", p_slug="saguaro-sample-roofing")["projects"][0]["slug"] == slug)
ok("business without approved work has no page", must("pilot_public_business", p_slug="example-pavers-of-plano") is None)

# A later edit keeps the approved version public until fresh approval.
s3 = must("pilot_save_project", p_token=A, p_project_id=pa, p_fields={**F, "work": "Completely different text about the same job."}, p_photos=[dict(kind="after", keep=True)])
ok("public page keeps the approved version after an edit", must("pilot_public_project", p_slug=slug)["work"].endswith("cracked tiles."))

# Requests.
R = dict(p_slug=slug, p_source="share", p_name="Jordan Test", p_postal="85032", p_work="Our tile roof leaks near the chimney after rain.", p_timeframe="within_month", p_method="email", p_value="jordan@example.com", p_authorized=True, p_trap="")
refused("authorization required", "authorization_required", "pilot_submit_request", **{**R, "p_authorized": False, "p_key": str(uuid.uuid4())})
refused("outside the area", "postal_outside_area", "pilot_submit_request", **{**R, "p_postal": "75024", "p_key": str(uuid.uuid4())})
refused("canadian code outside phoenix", "postal_outside_area", "pilot_submit_request", **{**R, "p_postal": "V5K 0A1", "p_key": str(uuid.uuid4())})
refused("links refused", "request_refused", "pilot_submit_request", **{**R, "p_work": "Cheap roofs at http://spam.example now", "p_key": str(uuid.uuid4())})
refused("honeypot refused", "request_refused", "pilot_submit_request", **{**R, "p_trap": "x", "p_key": str(uuid.uuid4())})
refused("bad contact", "invalid_contact", "pilot_submit_request", **{**R, "p_method": "phone", "p_value": "12345", "p_key": str(uuid.uuid4())})
refused("unknown project", "project_unavailable", "pilot_submit_request", **{**R, "p_slug": "nope", "p_key": str(uuid.uuid4())})
tester("setting", None, "fail_saves:on")
k = str(uuid.uuid4())
good, out = rpc("pilot_submit_request", **R, p_key=k)
ok("failed save gives no reference", not good and out == "pilot_save_failed")
tester("setting", None, "fail_saves:off")
ok("failed save left no request", len(must("pilot_inbox", p_token=A)) == 0)
r1 = must("pilot_submit_request", **R, p_key=k)
ok("reference issued after save", r1["reference"].startswith("RV-") and r1["repeat"] is False)
r1b = must("pilot_submit_request", **R, p_key=k)
ok("retry returns the same reference", r1b["reference"] == r1["reference"] and r1b["repeat"] is True)
inbox = must("pilot_inbox", p_token=A)
ok("retry did not create a second request", len(inbox) == 1 and inbox[0]["notification"] == "delivered" and inbox[0]["source"] == "share")
r2 = must("pilot_submit_request", **R, p_key=str(uuid.uuid4()))
inbox = must("pilot_inbox", p_token=A)
ok("second submission is kept as a duplicate and not delivered again", len(inbox) == 2 and sorted(x["status"] for x in inbox) == ["duplicate", "received"] and [x for x in inbox if x["status"] == "duplicate"][0]["notification"] is None)
ok("B's inbox is empty", must("pilot_inbox", p_token=B) == [])
rid = [x for x in inbox if x["status"] == "received"][0]["id"]
refused("B cannot update A's request", "pilot_forbidden", "pilot_request_update", p_token=B, p_request_id=rid, p_status="contacted", p_reason="", p_estimate_day=None)
refused("lost needs a reason", "reason_required", "pilot_request_update", p_token=A, p_request_id=rid, p_status="lost", p_reason="", p_estimate_day=None)
refused("scheduling needs a day", "day_required", "pilot_request_update", p_token=A, p_request_id=rid, p_status="estimate_scheduled", p_reason="", p_estimate_day=None)
must("pilot_request_update", p_token=A, p_request_id=rid, p_status="estimate_scheduled", p_reason="", p_estimate_day="2026-12-22")
x = [x for x in must("pilot_inbox", p_token=A) if x["id"] == rid][0]
ok("status history is kept", x["status"] == "estimate_scheduled" and [e["status"] for e in x["events"]] == ["received", "estimate_scheduled"])
# Failed notice, then retry.
tester("setting", None, "notify_fail:on")
must("pilot_submit_request", **{**R, "p_value": "sam@example.com", "p_name": "Sam Test"}, p_key=str(uuid.uuid4()))
ok("failed notice is recorded, request is saved", any(x["notification"] == "failed" for x in must("pilot_inbox", p_token=A)))
tester("retry_notifications")
ok("retry while failing stays failed", any(x["notification"] == "failed" for x in must("pilot_inbox", p_token=A)))
tester("setting", None, "notify_fail:off"); tester("retry_notifications")
ok("retry delivers once", all(x["notification"] in ("delivered", None) for x in must("pilot_inbox", p_token=A)))

# Withdrawal of advertising only, with a provider that fails first.
refused("sponsored needs a live promotion permission", "invalid_input", "pilot_submit_request", **{**R, "p_source": "made_up", "p_key": str(uuid.uuid4())})
tester("start_promotion", pa)
ok("sponsored state is shown", must("pilot_public_project", p_slug=slug)["sponsored_now"] is True)
tester("setting", None, "provider_fail:on")
rv = must("pilot_revoke", p_link=revoke, p_scope="paid_promotion", p_reason="changed my mind")
ok("advertising withdrawn, free page stays", rv["paid_active"] is False and rv["free_active"] is True and rv["public_now"] is True)
ok("provider failure is not reported as stopped", rv["takedown"]["provider_status"] == "failed" and rv["takedown"]["provider_ack_at"] is None)
pub = must("pilot_public_project", p_slug=slug)
ok("free page remains, sponsorship blocked", pub is not None and pub["paid_ok"] is False and pub["sponsored_now"] is False)
refused("sponsored request blocked after withdrawal", "project_unavailable", "pilot_submit_request", **{**R, "p_source": "sponsored", "p_value": "new@example.com", "p_key": str(uuid.uuid4())})
refused("promotion cannot restart", "paid_permission_required", "pilot_tester_act", p_token=T, p_action="start_promotion", p_id=pa, p_value=None)
td = must("pilot_tester_state", p_token=T)["takedowns"][0]
tester("provider_retry", td["id"]); tester("provider_retry", td["id"])
ok("repeated failure escalates", must("pilot_tester_state", p_token=T)["takedowns"][0]["provider_status"] == "escalated")
ok("still not reported as stopped", must("pilot_revoke_open", p_link=revoke)["takedown"]["provider_ack_at"] is None)
tester("setting", None, "provider_fail:off"); tester("provider_ack", td["id"])
ok("acknowledgement is recorded", must("pilot_revoke_open", p_link=revoke)["takedown"]["provider_status"] == "acknowledged")

# Full withdrawal.
rv = must("pilot_revoke", p_link=revoke, p_scope="all", p_reason="")
ok("everything withdrawn", rv["free_active"] is False and rv["public_now"] is False and rv["takedown"]["provider_status"] == "not_applicable")
ok("public page is gone", must("pilot_public_project", p_slug=slug) is None)
ok("public photo is gone", must("pilot_public_asset", p_asset_id=asset2) is None)
ok("gone from the list", all(p["slug"] != slug for p in must("pilot_public_list", p_metro="", p_trade="")))
ok("business page is gone with its only project", must("pilot_public_business", p_slug="saguaro-sample-roofing") is None)
refused("new requests blocked", "project_unavailable", "pilot_submit_request", **{**R, "p_value": "late@example.com", "p_key": str(uuid.uuid4())})
refused("owner cannot republish without new approval", "not_ready_to_publish", "pilot_set_publish", p_token=A, p_project_id=pa, p_on=True)
ok("earlier requests stay in the inbox", len(must("pilot_inbox", p_token=A)) == 3)
hist = [p for p in must("pilot_my_business", p_token=A)["projects"][0]["permissions"]]
ok("withdrawal history is kept", len(hist) == 4 and all(p["withdrawn_at"] for p in hist))

tester("reset")
print(f"{passed} passed, {failed} failed"); sys.exit(1 if failed else 0)
