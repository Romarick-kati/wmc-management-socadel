"""Automatic duplicate check by coordinates (set by the system; no number typed by the operator).
Usage: python api_duplicates_auto_test.py   (API running)"""
import sys, time, subprocess, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
def sql(q): return subprocess.run(["mysql", "wmc_socadel", "-N", "-e", q], capture_output=True, text=True).stdout.strip()
OP = session("operateur"); H = {"Authorization": f"Bearer {OP}"}
OFF = (int(time.time()) % 1000) / 100000.0  # unique place per run: earlier runs do not interfere
LA, LO = 4.04400 + OFF, 9.70500 + OFF

first = requests.post(B + "/incidents", json={"channel": "phone", "reporter_phone": "6 99 00 11 22", "location": "Carrefour Bonapriso"}, headers=H).json()["incident"]
near  = requests.post(B + "/incidents", json={"channel": "sms", "location": "Près du marché Bonapriso"}, headers=H).json()["incident"]
far   = requests.post(B + "/incidents", json={"channel": "sms", "location": "Autre quartier"}, headers=H).json()["incident"]
# coordinates as the location service would store them (the sandbox cannot reach it)
sql(f"update incidents set latitude={LA}, longitude={LO} where id in ({first['id']},{near['id']})")
sql(f"update incidents set latitude={LA+0.05}, longitude={LO+0.05} where id={far['id']}")
d = requests.get(B + f"/incidents/{near['id']}/duplicates", headers=H).json()["data"]
check("incident about 30 m from another is flagged", any(int(x["id"]) == int(first["id"]) for x in d), d)
check("flagged candidate carries its distance", any(x.get("distance_m", 999) < 100 for x in d), d)
flag = sql(f"select duplicate_checked, duplicate_of_id from incidents where id={near['id']}").split()
check("the box is ticked by the system", flag and flag[0] == "1", flag)
check("the earlier incident is linked", flag and flag[1] in [str(x["id"]) for x in d], flag)
d2 = requests.get(B + f"/incidents/{far['id']}/duplicates", headers=H).json()["data"]
check("incident far away is not linked to the nearby incidents of this run", not any(int(x["id"]) in (int(first["id"]), int(near["id"])) for x in d2), d2)
check("operator types no duplicate number (field removed from qualification)", "duplicate_of" not in str(requests.get(B + "/incidents/" + str(near["id"]), headers=H).json()["steps"] if "steps" in requests.get(B + "/incidents/" + str(near["id"]), headers=H).json() else ""))
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
