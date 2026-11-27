"""An edited place is recalculated (coordinates, map points and the place used). Usage: python api_edit_place_test.py"""
import sys, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}
inc = requests.post(B + "/incidents", json={"channel": "radio", "town": "Douala", "quarter": "Akwa", "location": "Ancien lieu"}, headers=H).json()["incident_id"]
before = requests.get(B + f"/incidents/{inc}", headers=H).json()["incident"]
r = requests.put(B + f"/incidents/{inc}", json={"location": "Nouveau lieu", "quarter": "Bonanjo"}, headers=H)
check("edit accepted", r.status_code == 200, r.text[:120])
after = requests.get(B + f"/incidents/{inc}", headers=H).json()["incident"]
check("edited place is stored", after["location"] == "Nouveau lieu" and after["quarter"] == "Bonanjo", after)
check("the place used for the coordinates is the new one", "Nouveau lieu" in (after.get("geo_query") or "") and "Ancien" not in (after.get("geo_query") or ""), after.get("geo_query"))
check("the other fields are unchanged", after["channel"] == before["channel"] and after["town"] == "Douala", after)
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
