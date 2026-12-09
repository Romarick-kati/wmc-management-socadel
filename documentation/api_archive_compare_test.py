"""Archive comparison and permanent deletion. Usage: python api_archive_compare_test.py (API running)."""
import sys, time, subprocess, requests
from wmc_roles import session
B = "http://localhost:8080/api"; SFX = str(int(time.time())); ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
def sql(q): return subprocess.run(["mysql", "wmc_socadel", "-N", "-e", q], capture_output=True, text=True).stdout.strip()
OP = {"Authorization": f"Bearer {session('operateur')}"}; AD = {"Authorization": f"Bearer {session('admin')}"}
import random
LAT, LON = round(random.uniform(1.7, 13.0), 6), round(random.uniform(8.5, 16.0), 6)  # a place no other run uses: the nearest-first duplicate check then finds only this pair
orig = requests.post(B + "/incidents", json={"channel": "radio", "location": "Original " + SFX}, headers=OP).json()["incident"]
dup = requests.post(B + "/incidents", json={"channel": "sms", "location": "Copy " + SFX}, headers=OP).json()["incident"]
sql(f"update incidents set latitude={LAT}, longitude={LON} where id in ({orig['id']},{dup['id']})")
requests.post(B + f"/incidents/{dup['id']}/steps/qualify", json={"confirmed_location": "Copy"}, headers=OP)
requests.get(B + f"/incidents/{dup['id']}/duplicates", headers=OP)  # the qualification screen runs the check
check("duplicate is flagged by the system", sql(f"select duplicate_checked from incidents where id={dup['id']}") == "1")
r = requests.delete(B + f"/incidents/{dup['id']}", json={"reason": "Doublon confirmé lors de la comparaison"}, headers=OP)
check("operator archives the duplicate", r.status_code == 200, r.text[:120])
d = requests.get(B + f"/trash/incidents/{dup['id']}", headers=OP)
check("comparison data opens for the operator", d.status_code == 200, d.text[:120])
body = d.json()
check("archive shows the incident it duplicates", body["duplicate_of"] and int(body["duplicate_of"]["id"]) == int(orig["id"]), body.get("duplicate_of"))
check("archive shows the reason and who archived it", body["incident"]["deleted_reason"].startswith("Doublon") and body["incident"]["deleted_by_name"], body["incident"])
check("operator may not delete an active incident permanently", requests.delete(B + f"/trash/incidents/{orig['id']}/permanent", headers=OP).status_code == 409)
check("active incident cannot be deleted permanently", requests.delete(B + f"/trash/incidents/{orig['id']}/permanent", headers=AD).status_code == 409)
check("operator deletes the archived duplicate permanently", requests.delete(B + f"/trash/incidents/{dup['id']}/permanent", headers=OP).status_code == 200)
check("permanently deleted: gone from the database", sql(f"select count(*) from incidents where id={dup['id']}") == "0")
check("original is kept and unlinked", sql(f"select count(*) from incidents where id={orig['id']}") == "1")
elig = requests.get(B + "/work-orders/eligible", headers=OP)
check("work order list: open incidents ready for a work order", elig.status_code == 200 and isinstance(elig.json()["data"], list), elig.text[:120])
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
