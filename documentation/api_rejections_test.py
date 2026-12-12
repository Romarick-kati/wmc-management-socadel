"""The return of step 21 (document): "Demande de complément" returns the work for additional information.
A comment is mandatory; while the return is open, only the field report and the validation can be recorded;
the corrected report and a new approval let the work continue. Usage: python api_rejections_test.py (API running)."""
import sys, time, uuid, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}; SFX = str(int(time.time()))
def post(path, body): return requests.post(B + path, json=body, headers=H)
def wo_at_validation():
    inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "RJ " + SFX + str(uuid.uuid4())[:4], "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
    for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}),
                 ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
        post(f"/incidents/{inc}/steps/{s}", b)
    unit = requests.post(B + "/units", json={"name": "UR " + SFX + str(uuid.uuid4())[:6]}, headers=H).json()["unit"]["id"]
    post(f"/incidents/{inc}/steps/orient", {"target_unit_id": unit})
    wo = int(post("/work-orders", {"incident_id": inc, "intervention_type": "Repair", "actions": "RJ"}).json()["work_order"]["id"])
    tm = requests.post(B + "/field-teams", json={"name": "TRJ " + SFX + str(uuid.uuid4())[:6], "leader_name": "L"}, headers=H).json()["team"]["id"]
    for s, b in [("preparation", {"competencies_checked": True}), ("planning", {"planned_start": "2026-12-03 08:00", "planned_end": "2026-12-03 12:00"}),
                 ("team_designation", {"team_id": tm}), ("monitoring", {"follow_up": "RAS"}), ("ccr", {"consignation_required": False}),
                 ("departure", {"departure_confirmed": True}), ("arrival", {"arrived_at": "2026-12-03 09:00", "area_secured": True}),
                 ("diagnosis", {"fault_location": "Pole"}), ("blockage", {"blocked": False}), ("execution", {"work_done": "Done"}),
                 ("t1", {"restored_at": "2026-12-03 10:00", "service_restored": "Fully Restored"}),
                 ("t2", {"completed_at": "2026-12-03 11:00", "resolution": "Final", "returned_to_service": True}),
                 ("field_report", {"actual_start": "2026-12-03 09:30", "actual_end": "2026-12-03 10:30", "work_summary": "Done", "team_signature": True}),
                 ("wmc_validation", None)]:
        if b is not None: post(f"/work-orders/{wo}/steps/{s}", b)
    return inc, wo

inc, wo = wo_at_validation()
r = post(f"/work-orders/{wo}/steps/wmc_validation", {"decision": "Requires Correction"})
check("a return for additional information without a comment is refused", r.status_code == 422, r.status_code)
r = post(f"/work-orders/{wo}/steps/wmc_validation", {"decision": "Requires Correction", "comments": "Photos avant/après manquantes"})
check("the return is recorded with its comment", r.status_code == 201, r.text[:160])
r = post(f"/work-orders/{wo}/steps/network_decision", {"network_modified": False})
check("while the return is open, the next step is refused", r.status_code == 409 and "wmc_validation" in r.text, r.text[:160])
r = post(f"/work-orders/{wo}/steps/field_report", {"work_summary": "Complete, photos added", "team_signature": True})
check("the corrected field report is accepted", r.status_code == 201, r.text[:160])
r = post(f"/work-orders/{wo}/steps/wmc_validation", {"decision": "Approved", "comments": "Complément reçu, conforme"})
check("the new validation (Validation WMC) is accepted after the correction", r.status_code == 201, r.text[:160])
r = post(f"/work-orders/{wo}/steps/network_decision", {"network_modified": False})
check("after the validation, step 22 opens", r.status_code == 201, r.text[:160])
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
