"""Validation loop: rejected or to correct sends the work back; a corrected field report is needed before re-validating.
Usage: python api_validation_loop_test.py (API running)."""
import sys, time, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}; SFX = str(int(time.time()))
def post(path, body): return requests.post(B + path, json=body, headers=H)
def W(wo, step, body, expect=201):
    r = post(f"/work-orders/{wo}/steps/{step}", body); return r
inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "Loop " + SFX, "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}), ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
    post(f"/incidents/{inc}/steps/{s}", b)
unit = requests.post(B + "/units", json={"name": "Loop unit " + SFX}, headers=H).json()["unit"]["id"]
post(f"/incidents/{inc}/steps/orient", {"target_unit_id": unit})
wo = post("/work-orders", {"incident_id": inc, "intervention_type": "Repair", "actions": "Loop"}).json()["work_order"]["id"]
team = requests.post(B + "/field-teams", json={"name": "Loop team " + SFX, "leader_name": "L"}, headers=H).json()["team"]["id"]
for s, b in [("preparation", {"competencies_checked": True}), ("planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z"}), ("team_designation", {"team_id": team}), ("monitoring", {"follow_up": "RAS"}), ("ccr", {"consignation_required": False}), ("departure", {"departure_confirmed": True}), ("arrival", {"arrival_status": "On site", "arrived_at": "2026-12-08 09:00", "area_secured": True}), ("diagnosis", {"fault_location": "Pole 12"}), ("blockage", {"blocked": False}), ("execution", {"work_done": "Done"}), ("t1", {"service_restored": "Fully Restored"}), ("t2", {"resolution": "Final", "returned_to_service": True}), ("field_report", {"work_summary": "OK", "team_signature": True})]:
    W(wo, s, b)
check("field report saved: the work order is Done", requests.get(B + f"/work-orders/{wo}", headers=H).json()["work_order"]["status"] == "Done")
r = W(wo, "wmc_validation", {"decision": "Requires Correction", "comments": "Test reason"})
check("validation 'to correct' is recorded", r.status_code == 201, r.text[:150])
st = requests.get(B + f"/work-orders/{wo}", headers=H).json()["work_order"]["status"]
check("the work order goes back to in progress", st == "InProgress", st)
r = W(wo, "network_decision", {"network_modified": False})
check("step 21 is refused while not approved", r.status_code == 409, r.status_code)
r = W(wo, "wmc_validation", {"decision": "Approved", "comments": "Test reason"})
check("a new validation without a corrected field report is refused", r.status_code == 409, r.text[:160])
W(wo, "field_report", {"work_summary": "Corrected", "team_signature": True})
check("the corrected field report makes the work order Done again", requests.get(B + f"/work-orders/{wo}", headers=H).json()["work_order"]["status"] == "Done")
r = W(wo, "wmc_validation", {"decision": "Approved", "comments": "Test reason"})
check("the corrected work can now be approved", r.status_code == 201, r.text[:160])
r = W(wo, "network_decision", {"network_modified": False})
check("step 21 opens after approval", r.status_code == 201, r.text[:160])
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
