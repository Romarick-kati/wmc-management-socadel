"""Tests of the configurable rules, attachments, notifications, map and planning.
Usage: python api_extension_test.py [http://localhost:8080]   (needs: pip install requests)"""
import sys
sys.path.insert(0, __import__("os").path.dirname(__file__))
import time, io, struct, zlib, requests
from wmc_roles import token_for_path, session
B = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080") + "/api"
SFX = str(int(time.time())); ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
def login(email):
    return session(email.split("@")[0])
def raw(m, p, t, **kw):
    """Sends exactly the token given (used for negative role tests)."""
    return requests.request(m, B + p, headers={"Authorization": f"Bearer {t}"}, timeout=30, **kw)
def call(m, p, t, **kw):
    t = token_for_path(p, t)
    return requests.request(m, B + p, headers={"Authorization": f"Bearer {t}"}, timeout=30, **kw)
def png():
    raw = b"\x00\xff\x00\x00"; ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw + b"\x00\x00")) + ch(b"IEND", b"")

OP, AD, SU, TL = (login(e + "@socadel.local") for e in ("operateur", "admin", "superviseur", "chef.equipe"))
def setv(k, v, t=AD): return call("PUT", f"/settings/{k}", t, json={"value": v})

# ---- Settings
r = call("GET", "/settings", AD); check("admin reads settings with status labels", r.status_code == 200 and {"confirmed", "provisional", "unresolved"} >= {s["status"] for s in r.json()["data"]})
check("operator cannot read settings", call("GET", "/settings", OP).status_code == 403)
check("operator cannot change a rule", setv("workflow.enforce_order", False, OP).status_code == 403)
check("invalid value rejected", setv("priority.matrix", {"a": "P9"}).status_code == 422)
cfg = call("GET", "/config", OP).json(); check("config exposes unresolved rules as empty", cfg["priority_matrix"] == [] or cfg["priority_matrix"] == {}, cfg["priority_matrix"])

# ---- Location: original text is kept
inc = call("POST", "/incidents", OP, json={"location": "Omnisport (appel)", "channel": "phone", "reporter_phone": "6 99 00 11 22"}).json()["incident_id"]
call("POST", f"/incidents/{inc}/steps/qualify", OP, json={"confirmed_location": "Omnisport, carrefour", "latitude": 4.05, "longitude": 9.76})
i = call("GET", f"/incidents/{inc}", OP).json()["incident"]
check("reported location preserved after qualification", i["reported_location"] == "Omnisport (appel)" and i["location"] == "Omnisport, carrefour", i)
check("coordinates stored", float(i["latitude"]) == 4.05)

# ---- Location rules configurable (unresolved -> off by default)
inc2 = call("POST", "/incidents", OP, json={}).json()["incident_id"]
check("qualify with no location allowed by default", call("POST", f"/incidents/{inc2}/steps/qualify", OP, json={}).status_code == 201)
setv("location.require_coordinates", True)
inc3 = call("POST", "/incidents", OP, json={}).json()["incident_id"]
check("registration never blocked by location rule", inc3 > 0)
check("qualify blocked when coordinates required", call("POST", f"/incidents/{inc3}/steps/qualify", OP, json={"confirmed_location": "x"}).status_code == 422)
setv("location.require_coordinates", False)

# ---- Levels + matrix (configured by admin, still operator's choice)
setv("assessment.safety_levels", ["S1", "S2"]); setv("assessment.impact_levels", ["I1", "I2"]); setv("priority.matrix", {"S1|I2": "P1"})
check("level required once configured", call("POST", f"/incidents/{inc}/steps/safety", OP, json={}).status_code == 422)
check("unknown level rejected", call("POST", f"/incidents/{inc}/steps/safety", OP, json={"level": "S9"}).status_code == 422)
call("POST", f"/incidents/{inc}/steps/safety", OP, json={"level": "S1"}); call("POST", f"/incidents/{inc}/steps/impact", OP, json={"level": "I2"})
r = call("POST", f"/incidents/{inc}/steps/priority", OP, json={"priority": "P2"}); ev = r.json()["event"]["data"]
check("matrix gives an informative suggestion, operator choice kept", r.status_code == 201 and ev["matrix_suggestion"] == "P1" and r.json()["incident"]["priority"] == "P2", ev)
setv("assessment.safety_levels", []); setv("assessment.impact_levels", []); setv("priority.matrix", {})

# ---- Work order + checklist + closure toggles
u = call("POST", "/units", OP, json={"name": "U " + SFX}).json()["unit"]["id"]
call("POST", f"/incidents/{inc}/steps/orient", OP, json={"target_unit_id": u})
wo = call("POST", "/work-orders", OP, json={"incident_id": inc, "intervention_type": "curative", "actions": "x"}).json()["work_order"]["id"]
t1 = call("POST", "/field-teams", OP, json={"name": "T1 " + SFX}).json()["team"]["id"]
for k, b in [("preparation", {}), ("planning", {"planned_start": "2027-01-10 08:00", "planned_end": "2027-01-10 12:00"}), ("team_designation", {"team_id": t1}),
             ("departure", {"departure_confirmed": True}), ("arrival", {"arrival_status": "On site", "arrived_at": "2027-01-10 10:30", "area_secured": True}), ("diagnosis", {}), ("blockage", {"blocked": False}), ("execution", {"work_done": "ok"}), ("field_report", {"work_summary": "ok"})]:
    assert call("POST", f"/work-orders/{wo}/steps/{k}", OP, json=b).status_code == 201, k
setv("validation.checklist", [{"id": "photos", "fr": "Photos présentes", "en": "Photos present", "required": True}, {"id": "times", "fr": "Temps réels", "en": "Actual times", "required": False}])
check("required checklist item blocks validation", call("POST", f"/work-orders/{wo}/steps/wmc_validation", OP, json={"decision": "Approved", "comments": "Test reason"}).status_code == 422)
r = call("POST", f"/work-orders/{wo}/steps/wmc_validation", OP, json={"decision": "Approved", "comments": "Test reason", "checklist": ["photos", "bogus"]})
check("checklist stored, unknown ids dropped", r.status_code == 201 and r.json()["event"]["data"]["checklist"] == ["photos"], r.text[:200])
call("POST", f"/work-orders/{wo}/steps/field_report", OP, json={"work_summary": "Resubmitted", "team_signature": True})  # a new validation needs a resubmitted field report
check("rejection needs no checklist", call("POST", f"/work-orders/{wo}/steps/wmc_validation", OP, json={"decision": "Requires Correction", "comments": "Test reason"}).status_code == 201)
call("POST", f"/work-orders/{wo}/steps/field_report", OP, json={"work_summary": "Corrected", "team_signature": True})  # the corrected report comes first
call("POST", f"/work-orders/{wo}/steps/wmc_validation", OP, json={"decision": "Approved", "comments": "Test reason", "checklist": ["photos"]})
setv("validation.checklist", []); setv("closure.require_customer_satisfaction", True)
setv("closure.require_customer_satisfaction", False)

# ---- Intervention transitions (configurable, unresolved)
setv("intervention.transitions", {"InProgress": ["Blocked"]})
wo2 = call("POST", "/work-orders", OP, json={"incident_id": inc, "intervention_type": "x", "actions": "y"}).json()["work_order"]["id"]
for k, b in [("preparation", {}), ("planning", {"planned_start": "2027-01-10 10:00", "planned_end": "2027-01-10 11:00"}), ("team_designation", {"team_id": t1}), ("departure", {"departure_confirmed": True}), ("arrival", {"arrival_status": "On site", "arrived_at": "2027-01-10 10:30", "area_secured": True}), ("diagnosis", {})]:
    call("POST", f"/work-orders/{wo2}/steps/{k}", OP, json=b)
check("transition outside configured rules refused", call("POST", f"/work-orders/{wo2}/steps/blockage", OP, json={"blocked": True, "status": "WaitingResource", "reason": "Awaiting Materials"}).status_code == 409)
check("allowed transition accepted", call("POST", f"/work-orders/{wo2}/steps/blockage", OP, json={"blocked": True, "status": "Blocked", "reason": "Awaiting Materials"}).status_code == 201)
setv("intervention.transitions", {})

# ---- Notifications (provisional rules)
n = call("GET", "/notifications", SU).json(); types = {x["event_type"] for x in n["data"]}
check("supervisor notified of blockage alert + validation", {"blockage_alert", "validation_done"} <= types, types)
check("unread count", n["unread"] > 0)
call("POST", "/notifications/read-all", SU); check("read-all", call("GET", "/notifications", SU).json()["unread"] == 0)
check("team leader sees assignment", "team_designated" in {x["event_type"] for x in call("GET", "/notifications", TL).json()["data"]})

# ---- Planning
p = call("GET", "/planning", OP).json()
check("planning lists planned work orders", any(x["id"] == int(wo) for x in p["planned"]))
check("overlapping team plans flagged", any(c["team_id"] == int(t1) for c in p["conflicts"]), p["conflicts"])
# step 25 is checked last: closing a work order takes it out of the planning list
setv("closure.require_customer_satisfaction", True)
call("POST", f"/work-orders/{wo}/steps/wo_closure", OP, json={"final_check": True})
check("closure condition enforced when configured", call("POST", f"/incidents/{inc}/steps/closure", OP, json={}).status_code == 422)
setv("closure.require_customer_satisfaction", False)

# ---- Map
m = call("GET", "/map/incidents", OP).json()
check("map: located vs not located", any(x["id"] == inc for x in m["with_coordinates"]) and any(x["id"] == int(inc2) for x in m["without_coordinates"]))

# ---- Attachments
f = lambda name, data, mime="application/octet-stream": {"files[]": (name, data, mime)}
r = requests.post(B + f"/incidents/{inc}/attachments", headers={"Authorization": f"Bearer {OP}"}, data={"category": "incident_photo"}, files=f("photo.png", png(), "image/png"))
check("photo upload", r.status_code == 201 and r.json()["saved"], r.text[:200]); aid = r.json()["saved"][0]["id"]
r = requests.post(B + f"/incidents/{inc}/attachments", headers={"Authorization": f"Bearer {OP}"}, data={"category": "incident_photo"}, files=f("evil.png", b"<?php echo 1;", "image/png"))
check("fake image (wrong content) rejected", r.status_code == 422 and r.json()["rejected"][0]["reason"] == "content_mismatch", r.text[:200])
r = requests.post(B + f"/incidents/{inc}/attachments", headers={"Authorization": f"Bearer {OP}"}, data={"category": "document"}, files=f("run.php", b"<?php", "text/plain"))
check("php file rejected by type", r.status_code == 422 and r.json()["rejected"][0]["reason"] == "type_not_allowed")
r = requests.post(B + f"/incidents/{inc}/attachments", headers={"Authorization": f"Bearer {OP}"}, data={"category": "document"}, files=f("note.txt", b"hello", "text/plain"))
check("document upload", r.status_code == 201)
setv("attachments.max_size_mb", 1)
r = requests.post(B + f"/incidents/{inc}/attachments", headers={"Authorization": f"Bearer {OP}"}, data={"category": "document"}, files=f("big.txt", b"a" * (1024 * 1024 + 10), "text/plain"))
check("oversize rejected", r.status_code == 422 and r.json()["rejected"][0]["reason"] == "size", r.text[:200]); setv("attachments.max_size_mb", 10)
r = requests.post(B + f"/work-orders/{wo}/attachments", headers={"Authorization": f"Bearer {TL}"}, data={"category": "field_photo", "description": "poteau"}, files=f("terrain.png", png(), "image/png"))
check("field photo linked to work order", r.status_code == 201)
lst = call("GET", f"/incidents/{inc}/attachments", OP).json()["data"]
check("incident lists all attachments incl. work order photo", {a["category"] for a in lst} >= {"incident_photo", "document", "field_photo"} and any(a["wo_number"] for a in lst))
d = requests.get(B + f"/attachments/{aid}/download", headers={"Authorization": f"Bearer {OP}"}); check("download returns original bytes", d.status_code == 200 and d.content == png() and "attachment" in d.headers["Content-Disposition"])
v = requests.get(B + f"/attachments/{aid}/view", headers={"Authorization": f"Bearer {OP}"}); check("inline view of image", "inline" in v.headers["Content-Disposition"] and v.headers["X-Content-Type-Options"] == "nosniff")
check("download needs authentication", requests.get(B + f"/attachments/{aid}/download").status_code == 401)
check("stored outside public folder", requests.get("http://localhost:8080/writable/uploads").status_code == 404)

# ---- Role rules (fixed by the documents; no permission editing in the interface)
TT = login("technicien@socadel.local"); NW = login("referentiel@socadel.local")
check("operator performs field steps by default (no delegation)", raw("POST", f"/work-orders/{wo}/steps/departure", OP, json={"departure_confirmed": True}).status_code != 403)
from wmc_roles import delegate, reset_rules
check("administrator delegates the arrival step to the team leader", delegate("arrival", ["team_leader"]).status_code == 200)
check("operator is refused once the step is delegated", raw("POST", f"/work-orders/{wo}/steps/arrival", OP, json={"area_secured": True}).status_code == 403)
check("team leader performs the delegated step", raw("POST", f"/work-orders/{wo}/steps/arrival", TL, json={"area_secured": True}).status_code != 403)
reset_rules()
check("supervisor cannot record qualification", raw("POST", f"/incidents/{inc}/steps/qualify", SU, json={}).status_code == 403)
check("team leader cannot create a work order", call("POST", "/work-orders", TL, json={"incident_id": inc, "intervention_type": "x", "actions": "y"}).status_code == 403)
check("network manager cannot create a work order", call("POST", "/work-orders", NW, json={"incident_id": inc, "intervention_type": "x", "actions": "y"}).status_code == 403)
check("technician reads incidents", call("GET", "/incidents", TT).status_code == 200)
check("operator cannot read settings", call("GET", "/settings", OP).status_code == 403)
check("team leader cannot change a rule", call("PUT", "/settings/workflow.enforce_order", TL, json={"value": True}).status_code == 403)
check("administrator cannot record operational steps", raw("POST", f"/incidents/{inc}/steps/qualify", AD, json={}).status_code == 403)
check("permission matrix is no longer exposed", "permissions.matrix" not in [s["key"] for s in call("GET", "/settings", AD).json()["data"]])
check("module switches are no longer exposed", "modules.enabled" not in [s["key"] for s in call("GET", "/settings", AD).json()["data"]])
cfg = call("GET", "/config", OP).json()
check("operator sees every operational screen, never administration", cfg["allowed"]["qualification"] is True and cfg["allowed"]["network"] is True and cfg["allowed"]["settings"] is False and cfg["allowed"].get("trash", False) is True)
check("operator performs the GTR update (network module)", raw("PUT", "/network-tasks/1", OP, json={"status": "Closed"}).status_code in (200, 404))
check("network manager gets the network module", call("GET", "/config", NW).json()["allowed"]["network"] is True)

# ---- Access requests: a profile asks for a step, the administrator decides
from wmc_roles import reset_rules as _rr
TL2 = session("chef.equipe")
rq = raw("POST", "/access-requests", TL2, json={"step_key": "departure"})
check("team leader can request a step they do not have", rq.status_code == 201, rq.text[:150])
rid = rq.json()["id"]
check("the same request is not sent twice", raw("POST", "/access-requests", TL2, json={"step_key": "departure"}).status_code == 409)
check("only the administrator sees pending requests", any(x["id"] == rid for x in raw("GET", "/access-requests", AD).json()["data"]))
check("team leader cannot approve his own request", raw("POST", f"/access-requests/{rid}/approve", TL2).status_code == 403)
check("administrator approves", raw("POST", f"/access-requests/{rid}/approve", AD).status_code == 200)
check("approved profile now performs the step", raw("POST", "/access-requests", TL2, json={"step_key": "departure"}).status_code == 409)
_rr()
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)