"""Steps 21 to 26 end to end: network decision, GTR task, network reference update, closure, KPIs, REX.
Usage: python api_steps_21_26_test.py (API running)."""
import sys, time, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}; SFX = str(int(time.time()))
def post(path, body): return requests.post(B + path, json=body, headers=H)
def build(modified):
    inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "S2126 " + SFX + str(modified), "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
    for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}), ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
        post(f"/incidents/{inc}/steps/{s}", b)
    unit = requests.post(B + "/units", json={"name": "U2126 " + SFX + str(modified)}, headers=H).json()["unit"]["id"]
    post(f"/incidents/{inc}/steps/orient", {"target_unit_id": unit})
    wo = post("/work-orders", {"incident_id": inc, "intervention_type": "Repair", "actions": "S2126"}).json()["work_order"]["id"]
    team = requests.post(B + "/field-teams", json={"name": "T2126 " + SFX + str(modified), "leader_name": "L"}, headers=H).json()["team"]["id"]
    for s, b in [("preparation", {"competencies_checked": True}), ("planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z"}), ("team_designation", {"team_id": team}), ("monitoring", {"follow_up": "RAS"}), ("ccr", {"consignation_required": False}), ("departure", {"departure_confirmed": True}), ("arrival", {"area_secured": True}), ("diagnosis", {"fault_location": "Pole"}), ("blockage", {"blocked": False}), ("execution", {"work_done": "Done"}), ("t1", {"service_restored": "Fully Restored"}), ("t2", {"resolution": "Final", "returned_to_service": True}), ("field_report", {"work_summary": "OK", "team_signature": True}), ("wmc_validation", {"decision": "Approved", "comments": "Test reason"})]:
        post(f"/work-orders/{wo}/steps/{s}", b)
    return inc, wo

# network modified: the full path
inc, wo = build(True)
r = post(f"/work-orders/{wo}/steps/network_decision", {"network_modified": True})
check("step 21: network modified, recorded", r.status_code == 201, r.text[:150])
r = post(f"/work-orders/{wo}/steps/reference_update", {"update_status": "In Progress"})
check("step 23 opens after step 21", r.status_code == 201, r.text[:150])
r = post(f"/incidents/{inc}/steps/closure", {"supervisor_validation": True})
check("step 24 refused until the network reference is updated", r.status_code == 409 and "step 23" in r.text, r.status_code)
r = post(f"/work-orders/{wo}/steps/reference_update", {"update_status": "Updated", "systems_updated": "SIG, SCADA"})
check("step 23 updated, recorded", r.status_code == 201, r.text[:150])
r = post(f"/incidents/{inc}/steps/closure", {"supervisor_validation": True})
check("step 24: the incident closes", r.status_code == 201, r.text[:150])
inc_row = requests.get(B + f"/incidents/{inc}", headers=H).json()["incident"]
check("the incident is Closed", inc_row["status"] == "Closed", inc_row["status"])
r = post(f"/incidents/{inc}/steps/rex", {"rex_status": "Not Required"})
check("step 26: experience feedback after closure", r.status_code == 201, r.text[:150])
an = requests.get(B + "/analytics", headers=H).json()
check("step 25: KPI figures returned (MTTR and counts)", "kpi" in an and "mttr_hours" in an["kpi"] and an["kpi"]["mtbf"] is None, an.get("kpi"))

# network not modified: step 23 is not required and is refused; closure needs no network update
inc2, wo2 = build(False)
r = post(f"/work-orders/{wo2}/steps/network_decision", {"network_modified": False})
check("step 21: network not modified, recorded", r.status_code == 201, r.text[:150])
r = post(f"/work-orders/{wo2}/steps/reference_update", {"update_status": "Updated"})
check("step 23 refused when the network was not modified", r.status_code == 409, r.status_code)
r = post(f"/incidents/{inc2}/steps/closure", {"supervisor_validation": True})
check("step 24 closes without a network update", r.status_code == 201, r.text[:150])
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
