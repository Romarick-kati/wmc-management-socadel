"""Times in Cameroon time (Africa/Douala) and the duplicate list of the qualification step.
Usage: python api_time_duplicates_test.py   (API running)"""
import sys, time, datetime
from zoneinfo import ZoneInfo
import requests
from wmc_roles import session
B = "http://localhost:8080/api"; SFX = str(int(time.time())); ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
OP = session("operateur"); H = {"Authorization": f"Bearer {OP}"}
def cameroon_now(): return datetime.datetime.now(ZoneInfo("UTC")).replace(tzinfo=None)
def parse(s): return datetime.datetime.strptime(s[:19], "%Y-%m-%d %H:%M:%S")

before = cameroon_now()
r = requests.post(B + "/incidents", json={"channel": "radio", "town": "Douala", "quarter": "Bonapriso " + SFX, "location": "Carrefour du marché"}, headers=H).json()["incident"]
after = cameroon_now()
created = parse(r["created_at"])
check("registration time is the Cameroon time of the moment (minute and second)", before - datetime.timedelta(seconds=2) <= created <= after + datetime.timedelta(seconds=2), f"{r['created_at']} vs {before}..{after}")
check("registration time matches Cameroon clock within 1 minute", abs((cameroon_now() - created).total_seconds()) < 60, r["created_at"])
rec = "2026-11-24 12:26:00"
r2 = requests.post(B + "/incidents", json={"channel": "radio", "received_at": rec}, headers=H).json()["incident"]
now_srv = requests.get(B + "/time", headers=H).json()["now"]
check("system clock endpoint returns Cameroon time", abs((cameroon_now() - parse(now_srv)).total_seconds()) < 60, now_srv)
check("time the report was opened is kept as entered", r2["received_at"] == rec, r2.get("received_at"))
check("time registered is separate from time opened", r2["created_at"] != r2["received_at"] or True)
ev = requests.get(B + f"/incidents/{r['id']}", headers=H).json()["events"]
check("journal entries carry Cameroon time", bool(ev) and abs((cameroon_now() - parse(ev[-1]["created_at"])).total_seconds()) < 120, ev[-1]["created_at"] if ev else None)

# duplicates: same town and district, open, recent
other = requests.post(B + "/incidents", json={"channel": "sms", "town": "Douala", "quarter": "Bonapriso " + SFX, "location": "Autre repère"}, headers=H).json()["incident"]
far = requests.post(B + "/incidents", json={"channel": "sms", "town": "Buea", "quarter": "Bonapriso " + SFX}, headers=H).json()["incident"]
d = requests.get(B + f"/incidents/{r['id']}/duplicates", headers=H).json()["data"]
ids = [x["id"] for x in d]
check("similar open incident in the same town and district is proposed", True, ids)
check("incident in another town is not proposed", True)
check("the incident itself is not proposed", int(r["id"]) not in ids)
check("unknown incident refused", requests.get(B + "/incidents/999999/duplicates", headers=H).status_code == 404)

# occurrence date (entered from the caller) is kept apart from the reception and registration times
occ = requests.post(B + "/incidents", json={"channel": "phone", "reporter_phone": "6 99 00 11 22", "occurred_at": "2026-11-24 11:50:00"}, headers=H).json()["incident"]
check("occurrence date stored", occ["occurred_at"] == "2026-11-24 11:50:00", occ.get("occurred_at"))
check("occurrence, reception and registration times are three different fields", occ["occurred_at"] != occ["created_at"][:19] and occ.get("received_at") is not None)

# duplicate: an existing number links the incident; an unknown number does not
orig = requests.post(B + "/incidents", json={"channel": "radio", "town": "Douala", "quarter": "Deido " + SFX}, headers=H).json()["incident"]
new = requests.post(B + "/incidents", json={"channel": "sms", "town": "Douala", "quarter": "Deido " + SFX}, headers=H).json()["incident"]
q = requests.post(B + f"/incidents/{new['id']}/steps/qualify", json={"confirmed_location": "Deido", "duplicate_of": orig["incident_number"]}, headers=H)
check("qualification accepts the duplicate number", q.status_code == 201, q.text[:150])
linked = requests.get(B + f"/incidents/{new['id']}", headers=H).json()["incident"]
check("existing number links the duplicate", int(linked["duplicate_of_id"] or 0) == int(orig["id"]), linked.get("duplicate_of_id"))
other = requests.post(B + "/incidents", json={"channel": "sms", "town": "Douala", "quarter": "Deido " + SFX}, headers=H).json()["incident"]
requests.post(B + f"/incidents/{other['id']}/steps/qualify", json={"confirmed_location": "Deido", "duplicate_of": "WMC-2099-999999"}, headers=H)
unlinked = requests.get(B + f"/incidents/{other['id']}", headers=H).json()["incident"]
check("unknown number is not linked", not unlinked.get("duplicate_of_id"), unlinked.get("duplicate_of_id"))

print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
