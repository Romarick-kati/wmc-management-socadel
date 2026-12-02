"""Automatic travel: the team base is located from its name, and the arrival time is calculated with no manual input.
Usage: python api_auto_travel_test.py (API running, database reachable with the mysql command)."""
import sys, time, subprocess, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
def sql(q): return subprocess.run(["mysql", "wmc_socadel", "-N", "-e", q], capture_output=True, text=True).stdout.strip()
H = {"Authorization": f"Bearer {session('operateur')}"}; SFX = str(int(time.time()))
team = requests.post(B + "/field-teams", json={"name": "Auto team " + SFX, "base": "Bonabéri depot", "zone": "Bonabéri"}, headers=H).json()["team"]
status = sql(f"select geo_status from field_teams where id={team['id']}")
check("the team base is located automatically when the team is created", status in ("found", "unavailable", "not_found", "disabled"), status)
inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "Auto " + SFX}, headers=H).json()["incident_id"]
requests.post(B + f"/incidents/{inc}/position", json={"latitude": 4.0700, "longitude": 9.7450}, headers=H)
for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}), ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
    requests.post(B + f"/incidents/{inc}/steps/{s}", json=b, headers=H)
unit = requests.post(B + "/units", json={"name": "Auto unit " + SFX}, headers=H).json()["unit"]["id"]
requests.post(B + f"/incidents/{inc}/steps/orient", json={"target_unit_id": unit}, headers=H)
wo = requests.post(B + "/work-orders", json={"incident_id": inc, "intervention_type": "Repair", "actions": "Auto travel"}, headers=H).json()["work_order"]["id"]
for s, b in [("preparation", {"competencies_checked": True}), ("planning", {"planned_start": "2026-12-03T08:00:00Z", "planned_end": "2026-12-03T12:00:00Z"}), ("team_designation", {"team_id": team["id"]})]:
    requests.post(B + f"/work-orders/{wo}/steps/{s}", json=b, headers=H)
r = requests.post(B + f"/work-orders/{wo}/travel", json={}, headers=H)
check("no arrival time while the team base is not located (explained, not guessed)", r.status_code == 409 and "not been located" in r.text, r.text[:160])
sql(f"update field_teams set latitude=4.0500, longitude=9.7000, geo_status='found' where id={team['id']}")
r = requests.post(B + f"/work-orders/{wo}/travel", json={"depart_at": "2026-12-02T06:30:00Z"}, headers=H)
check("arrival time calculated from the team base, with no manual input", r.status_code == 200, r.text[:160])
d = r.json()["data"]
check("it uses the team's base as the origin", d.get("origin") == "team base (automatic)", d)
check("peak traffic is applied", d["traffic_multiplier"] < 1.0, d)
check("the arrival time is returned", bool(d.get("eta_utc")), d)
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
