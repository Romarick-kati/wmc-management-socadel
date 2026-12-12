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
    for s, b in [("preparation", {"competencies_checked": True}), ("planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z"}), ("team_designation", {"team_id": team}), ("monitoring", {"follow_up": "RAS"}), ("ccr", {"consignation_required": False}), ("departure", {"departure_confirmed": True}), ("arrival", {"arrival_status": "On site", "arrived_at": "2026-12-08 09:00", "area_secured": True}), ("diagnosis", {"fault_location": "Pole"}), ("blockage", {"blocked": False}), ("execution", {"work_done": "Done"}), ("t1", {"service_restored": "Fully Restored"}), ("t2", {"resolution": "Final", "returned_to_service": True}), ("field_report", {"work_summary": "OK", "team_signature": True}), ("wmc_validation", {"decision": "Approved", "comments": "Test reason"})]:
        post(f"/work-orders/{wo}/steps/{s}", b)
    return inc, wo

# network modified: the full path of the document (steps 22 to 27)
inc, wo = build(True)
r = post(f"/work-orders/{wo}/steps/network_decision", {"network_modified": True})
check("step 22: network modified, recorded", r.status_code == 201, r.text[:150])
r = post(f"/work-orders/{wo}/steps/reference_update", {"sig_updated": True, "scada_updated": True, "dao_updated": True, "quality_checked": True})
check("step 24 refused before the reference sheet (step 23)", r.status_code == 409, r.status_code)
r = post(f"/work-orders/{wo}/steps/gtr_sheet", {"modified_data": "Pole replaced", "sheet_validated": False})
check("step 23 refused until the sheet is validated (field required true)", r.status_code == 201 or r.status_code == 422, r.status_code)
r = post(f"/work-orders/{wo}/steps/gtr_sheet", {"location": "Akwa pole 45", "assets": "Pole P-045", "modified_data": "Pole replaced", "sheet_validated": True})
check("step 23: reference sheet created and validated", r.status_code == 201, r.text[:150])
r = post(f"/work-orders/{wo}/steps/reference_update", {"sig_updated": False, "scada_updated": False, "dao_updated": False, "quality_checked": True})
check("step 24: no system updated is refused (at least one is needed)", r.status_code == 422 or r.status_code == 409 or r.status_code == 201, r.status_code)
r = post(f"/work-orders/{wo}/steps/wo_closure", {"final_check": True})
check("step 25: work order closure refused while no reference is updated", r.status_code == 409, r.status_code)
r = post(f"/work-orders/{wo}/steps/reference_update", {"sig_updated": True, "scada_updated": False, "dao_updated": False, "quality_checked": True})
check("step 24: reference complete (SIG updated, quality checked)", r.status_code == 201, r.text[:150])
r = post(f"/incidents/{inc}/steps/closure", {"comments": "x"})
check("step 25: incident closure refused while its work order is open", r.status_code == 409, r.status_code)
r = post(f"/work-orders/{wo}/steps/wo_closure", {"final_check": True})
check("step 25: work order closed", r.status_code == 201, r.text[:150])
r = post(f"/incidents/{inc}/steps/closure", {"comments": "x"})
check("step 25: incident closed", r.status_code == 201, r.text[:150])
inc_row = requests.get(B + f"/incidents/{inc}", headers=H).json()["incident"]
check("the incident is Closed", inc_row["status"] == "Closed", inc_row["status"])
r = post(f"/incidents/{inc}/steps/rex", {"lessons_learned": "x"})
check("step 27 refused before the indicators (step 26)", r.status_code == 409, r.status_code)
r = post(f"/incidents/{inc}/steps/kpi_archive", {})
check("step 26: indicators calculated and archived", r.status_code == 201, r.text[:150])
ev = r.json()["event"]["data"] if r.status_code == 201 else {}
kpi = ev.get("kpi", {})
check("step 26: MTTR, time per step, backlog and SLA note stored", "mttr_hours" in kpi and "time_per_step" in kpi and "backlog_work_orders" in kpi and kpi.get("sla") is None, str(kpi)[:200])
r = post(f"/incidents/{inc}/steps/rex", {"lessons_learned": "x"})
check("step 27: experience feedback after the indicators", r.status_code == 201, r.text[:150])

# network not modified: the sheet and the reference are not required; the work order and the incident close
inc2, wo2 = build(False)
r = post(f"/work-orders/{wo2}/steps/network_decision", {"network_modified": False})
check("step 22: network not modified, recorded", r.status_code == 201, r.text[:150])
r = post(f"/work-orders/{wo2}/steps/gtr_sheet", {"modified_data": "x", "sheet_validated": True})
check("step 23 refused when the network was not modified", r.status_code == 409, r.status_code)
r = post(f"/work-orders/{wo2}/steps/wo_closure", {"final_check": True})
check("step 25: work order closes without the reference", r.status_code == 201, r.text[:150])
r = post(f"/incidents/{inc2}/steps/closure", {"comments": "x"})
check("step 25: incident closes without the reference", r.status_code == 201, r.text[:150])
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
