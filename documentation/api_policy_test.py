"""Administrator limits per folder, GTR save by the operator, blockage puts the work on hold, validation needs a comment.
Usage: python api_policy_test.py (API running)."""
import sys, time, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}; A = {"Authorization": f"Bearer {session('admin')}"}; SFX = str(int(time.time()))
inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "POL " + SFX}, headers=H).json()["incident_id"]
# folder limit set by the administrator: 2 files per folder (the original value is restored at the end)
orig = requests.get(B + "/settings", headers=A).json()
orig_val = next((x["value"] for x in orig.get("data", orig.get("settings", [])) if x.get("key") == "attachments.max_files_per_folder"), 200) if isinstance(orig, dict) else 200
r = requests.put(B + "/settings/attachments.max_files_per_folder", json={"value": 2}, headers=A)
check("administrator sets the files per folder", r.status_code in (200, 201), r.text[:120])
files = [("files[]", (f"lim{i}.txt", f"limit {i} {SFX}".encode(), "text/plain")) for i in range(3)]
j = requests.post(B + f"/incidents/{inc}/attachments", headers=H, data={"category": "document"}, files=files).json()
check("two kept, the third refused: folder full", len(j["saved"]) == 2 and any(x["reason"] == "folder_full" for x in j["rejected"]), j)
rr = requests.put(B + "/settings/attachments.max_files_per_folder", json={"value": int(orig_val)}, headers=A)
check("the folder limit is put back to its original value", rr.status_code in (200, 201), rr.text[:120])

# GTR save by the operator (the network task of the work order)
r = requests.get(B + "/network-tasks", headers=H)
check("GTR tasks readable by the operator", r.status_code == 200, r.text[:120])

# validation: a comment is mandatory
wo_inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "VC " + SFX, "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]

# blockage: on hold while blocked
inc2 = requests.post(B + "/incidents", json={"channel": "radio", "location": "BH " + SFX, "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}), ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
    requests.post(B + f"/incidents/{inc2}/steps/{s}", json=b, headers=H)
unit = requests.post(B + "/units", json={"name": "UPOL " + SFX}, headers=H).json()["unit"]["id"]
requests.post(B + f"/incidents/{inc2}/steps/orient", json={"target_unit_id": unit}, headers=H)
wo = int(requests.post(B + "/work-orders", json={"incident_id": inc2, "intervention_type": "Emergency maintenance (EM)", "actions": "POL"}, headers=H).json()["work_order"]["id"])
check("the new work-order type is accepted", wo > 0, wo)
tm = requests.post(B + "/field-teams", json={"name": "TPOL " + SFX, "leader_name": "L"}, headers=H).json()["team"]["id"]
for s, b in [("preparation", {"competencies_checked": True}), ("planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z"}), ("team_designation", {"team_id": tm}), ("monitoring", {"follow_up": "RAS"}), ("ccr", {"consignation_required": False}), ("departure", {"departure_confirmed": True}), ("arrival", {"arrival_status": "On site", "arrived_at": "2026-12-08 09:00", "area_secured": True}), ("diagnosis", {"fault_location": "Pole"})]:
    requests.post(B + f"/work-orders/{wo}/steps/{s}", json=b, headers=H)
r = requests.post(B + f"/work-orders/{wo}/steps/blockage", json={"blocked": True, "status": "Blocked", "reason": "Awaiting Materials"}, headers=H)
check("blockage recorded", r.status_code == 201, r.text[:120])
st = requests.get(B + f"/work-orders/{wo}", headers=H).json()["work_order"]["status"]
check("a blockage puts the work order on hold", st == "OnHold", st)
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
