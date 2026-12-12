"""Blockage works both ways; teams: repeated sends and existing names; files: no double storage per folder.
Usage: python api_blockage_team_files_test.py (API running)."""
import sys, time, uuid, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}; SFX = str(int(time.time()))
def post(path, body, extra=None): return requests.post(B + path, json=body, headers={**H, **(extra or {})})

# 1. blockage: Yes holds the work until it is resolved; No lets it go on
def wo_to_execution():
    inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "BK " + SFX + str(uuid.uuid4())[:4], "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
    for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}), ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
        post(f"/incidents/{inc}/steps/{s}", b)
    unit = requests.post(B + "/units", json={"name": "UBK " + SFX + str(uuid.uuid4())[:6]}, headers=H).json()["unit"]["id"]
    post(f"/incidents/{inc}/steps/orient", {"target_unit_id": unit})
    wo = post("/work-orders", {"incident_id": inc, "intervention_type": "Repair", "actions": "BK"}).json()["work_order"]["id"]
    team = requests.post(B + "/field-teams", json={"name": "TBK " + SFX + str(uuid.uuid4())[:6], "leader_name": "L"}, headers=H).json()["team"]["id"]
    for s, b in [("preparation", {"competencies_checked": True}), ("planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z"}), ("team_designation", {"team_id": team}), ("monitoring", {"follow_up": "RAS"}), ("ccr", {"consignation_required": False}), ("departure", {"departure_confirmed": True}), ("arrival", {"arrival_status": "On site", "arrived_at": "2026-12-08 09:00", "area_secured": True}), ("diagnosis", {"fault_location": "Pole"})]:
        post(f"/work-orders/{wo}/steps/{s}", b)
    return wo
wo = wo_to_execution()
post(f"/work-orders/{wo}/steps/blockage", {"blocked": True, "status": "Blocked", "reason": "Awaiting Materials"})
r = post(f"/work-orders/{wo}/steps/execution", {"work_done": "x"})
check("blockage Yes: execution is held", r.status_code == 409, r.status_code)
r = post(f"/work-orders/{wo}/steps/blockage_resolved", {})
check("blockage resolved: recorded", r.status_code == 201, r.text[:150])
r = post(f"/work-orders/{wo}/steps/execution", {"work_done": "x"})
check("after resolution: execution opens", r.status_code == 201, r.text[:150])
wo2 = wo_to_execution()
post(f"/work-orders/{wo2}/steps/blockage", {"blocked": False})
r = post(f"/work-orders/{wo2}/steps/execution", {"work_done": "x"})
check("blockage No: execution opens directly", r.status_code == 201, r.text[:150])
r = post(f"/work-orders/{wo2}/steps/blockage_resolved", {})
check("blockage No: the resolution is not needed (refused)", r.status_code == 409, r.status_code)

# 2. teams: a repeated send gives the same team; an existing name asks first
name = "Team same " + SFX
rid = str(uuid.uuid4())
a = post("/field-teams", {"name": name, "leader_name": "A", "request_id": rid}, {"X-Request-Id": rid})
b = post("/field-teams", {"name": name, "leader_name": "A", "request_id": rid}, {"X-Request-Id": rid})
check("the same request sent twice gives one team", a.status_code == 201 and b.status_code == 201 and a.json()["team"]["id"] == b.json()["team"]["id"], (a.text[:80], b.text[:80]))
c = post("/field-teams", {"name": name, "leader_name": "C"})
check("an existing name is flagged before it is saved", c.status_code == 409 and c.json().get("errors", {}).get("name") == "exists", c.text[:200])
d = post("/field-teams", {"name": name, "leader_name": "D", "confirm_same_name": True})
check("after confirmation the team is created", d.status_code == 201, d.text[:150])

# 3. files: the same file is stored once per folder (registration, or one work order)
inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "FILES " + SFX}, headers=H).json()["incident_id"]
doc = ("same.txt", b"identical content " + SFX.encode(), "text/plain")
r1 = requests.post(B + f"/incidents/{inc}/attachments", headers=H, data={"category": "document"}, files=[("files[]", doc)]).json()
r2 = requests.post(B + f"/incidents/{inc}/attachments", headers=H, data={"category": "document"}, files=[("files[]", doc)]).json()
check("first copy kept", len(r1["saved"]) == 1, r1)
check("the same file again in the same folder is refused", len(r2["saved"]) == 0 and r2["rejected"][0]["reason"] == "already_in_folder", r2)
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
