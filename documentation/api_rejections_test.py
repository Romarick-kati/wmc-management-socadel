"""Refusals of the process: a comment is mandatory, the work cannot move forward, the work order follows,
and a correction lets it continue. Usage: python api_rejections_test.py (API running)."""
import sys, time, uuid, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}; SFX = str(int(time.time()))
def post(path, body): return requests.post(B + path, json=body, headers=H)
def status(wo): return requests.get(B + f"/work-orders/{wo}", headers=H).json()["work_order"]["status"]
def wo_at_planning():
    inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "RJ " + SFX + str(uuid.uuid4())[:4], "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
    for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}), ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
        post(f"/incidents/{inc}/steps/{s}", b)
    unit = requests.post(B + "/units", json={"name": "UR " + SFX + str(uuid.uuid4())[:6]}, headers=H).json()["unit"]["id"]
    post(f"/incidents/{inc}/steps/orient", {"target_unit_id": unit})
    wo = int(post("/work-orders", {"incident_id": inc, "intervention_type": "Repair", "actions": "RJ"}).json()["work_order"]["id"])
    post(f"/work-orders/{wo}/steps/preparation", {"competencies_checked": True})
    return wo

# A. a refusal at planning
wo = wo_at_planning()
r = post(f"/work-orders/{wo}/steps/planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z", "permits_authorisations": "Rejected"})
check("a refusal without a comment is refused", r.status_code == 422, r.status_code)
r = post(f"/work-orders/{wo}/steps/planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z", "permits_authorisations": "Rejected", "comments": "Permit CCR n°45 refused: no outage window"})
check("a refusal with a comment is recorded", r.status_code == 201, r.text[:150])
check("the work order is on hold", status(wo) == "OnHold", status(wo))
r = post(f"/work-orders/{wo}/steps/team_designation", {"team_id": 1})
check("the work cannot move forward: the next step is blocked", r.status_code == 409 and "returned at step planning" in r.text.lower(), r.text[:160])
r = post(f"/work-orders/{wo}/steps/planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z", "permits_authorisations": "Approved", "comments": "Permit obtained"})
check("the correction at planning is accepted", r.status_code == 201, r.text[:150])
check("the work order goes back to in progress", status(wo) == "InProgress", status(wo))

# B. a field report returned for correction
wo2 = wo_at_planning()
for s, b in [("planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z", "permits_authorisations": "Approved"})]:
    post(f"/work-orders/{wo2}/steps/{s}", b)
tm = requests.post(B + "/field-teams", json={"name": "TRJ " + SFX + str(uuid.uuid4())[:6], "leader_name": "L"}, headers=H).json()["team"]["id"]
for s, b in [("team_designation", {"team_id": tm}), ("monitoring", {"follow_up": "RAS"}), ("ccr", {"consignation_required": False}), ("departure", {"departure_confirmed": True}), ("arrival", {"arrival_status": "On site", "arrived_at": "2026-12-08 09:00", "area_secured": True}), ("diagnosis", {"fault_location": "Pole"}), ("blockage", {"blocked": False}), ("execution", {"work_done": "Done"}), ("t1", {"service_restored": "Fully Restored"}), ("t2", {"resolution": "Final", "returned_to_service": True})]:
    post(f"/work-orders/{wo2}/steps/{s}", b)
r = post(f"/work-orders/{wo2}/steps/field_report", {"work_summary": "Incomplete", "report_status": "Returned for Correction"})
check("the field report returned without a comment is refused", r.status_code == 422, r.status_code)
r = post(f"/work-orders/{wo2}/steps/field_report", {"work_summary": "Incomplete", "report_status": "Returned for Correction", "comments": "Photos before/after missing"})
check("the field report is returned with its reason", r.status_code == 201, r.text[:150])
check("the work order is back in progress", status(wo2) == "InProgress", status(wo2))
r = post(f"/work-orders/{wo2}/steps/wmc_validation", {"decision": "Approved", "comments": "Ok"})
check("validation is blocked while the report is returned", r.status_code == 409, r.status_code)
r = post(f"/work-orders/{wo2}/steps/field_report", {"work_summary": "Complete, photos added", "report_status": "Resubmitted", "team_signature": True})
check("the corrected report is accepted", r.status_code == 201, r.text[:150])
check("the work order is Done again", status(wo2) == "Done", status(wo2))
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
