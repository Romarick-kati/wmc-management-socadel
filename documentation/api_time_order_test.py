"""Times are in order: an end time is never before (or equal to) its start time, and an occurrence time is never after
the reception time. Usage: python api_time_order_test.py (API running)."""
import sys, time, uuid, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}; SFX = str(int(time.time()))
def post(path, body): return requests.post(B + path, json=body, headers=H)
def wo_at_preparation():
    inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "TM " + SFX + str(uuid.uuid4())[:4], "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
    for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}), ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
        post(f"/incidents/{inc}/steps/{s}", b)
    unit = requests.post(B + "/units", json={"name": "UTM " + SFX + str(uuid.uuid4())[:6]}, headers=H).json()["unit"]["id"]
    post(f"/incidents/{inc}/steps/orient", {"target_unit_id": unit})
    wo = int(post("/work-orders", {"incident_id": inc, "intervention_type": "Repair", "actions": "TM"}).json()["work_order"]["id"])
    post(f"/work-orders/{wo}/steps/preparation", {"competencies_checked": True})
    return inc, wo

inc, wo = wo_at_preparation()
same_day = {"planned_start": "2026-12-08 12:00", "planned_end": "2026-12-08 11:00"}
r = post(f"/work-orders/{wo}/steps/planning", same_day)
check("planning: end 11:00 after start 12:00 on the same day is refused", r.status_code == 422 and "planned_end" in r.text, r.status_code)
check("planning: the message names the end time", "after the start" in r.text.lower() or "before_start" in r.text, r.text[:200])
r = post(f"/work-orders/{wo}/steps/planning", {"planned_start": "2026-12-08 12:00", "planned_end": "2026-12-08 12:00"})
check("planning: an end equal to the start is refused", r.status_code == 422, r.status_code)
r = post(f"/work-orders/{wo}/steps/planning", {"planned_start": "2026-12-08 12:00", "planned_end": "2026-12-08 13:00"})
check("planning: end 13:00 after start 12:00 is accepted", r.status_code == 201, r.text[:150])
r = post(f"/work-orders/{wo}/steps/planning", {"planned_start": "2026-12-08 22:00", "planned_end": "2026-12-09 06:00"})
check("planning: a window over midnight (next day end) is accepted", r.status_code == 201, r.text[:150])

r = post(f"/incidents/{inc}/steps/closure", {})
check("incident closure is still refused while open (no change to closure rule)", r.status_code == 409, r.status_code)
r = requests.post(B + "/incidents", json={"channel": "radio", "location": "OCC " + SFX, "town": "Douala", "quarter": "Akwa",
                                         "received_at": "2026-12-08 11:00", "occurred_at": "2026-12-08 12:00"}, headers=H)
check("intake: fault time 12:00 after reception 11:00 is refused", r.status_code == 422 and "occurred_at" in r.text, r.status_code)
r = requests.post(B + "/incidents", json={"channel": "radio", "location": "OCC2 " + SFX, "town": "Douala", "quarter": "Akwa",
                                         "received_at": "2026-12-08 12:00", "occurred_at": "2026-12-08 11:00"}, headers=H)
check("intake: fault time 11:00 before reception 12:00 is accepted", r.status_code == 201, r.text[:150])
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
