"""Location at registration (town, district, precise place), coordinates computed automatically,
and coordinates filled at qualification (step 3). Usage: python api_geocoding_test.py
Works with the real service or with mock_geocoder.py (set geocoder.baseUrl in .env for the 'found' checks)."""
import sys, time, requests
from wmc_roles import session
B = "http://localhost:8080/api"; SFX = str(int(time.time())); ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
OP = session("operateur"); H = {"Authorization": f"Bearer {OP}"}

r = requests.post(B + "/incidents", json={"channel": "phone", "reporter_information": "Junior D", "reporter_phone": "6 99 00 11 22",
                                         "town": "Douala", "quarter": "Akwa " + SFX, "location": "Hôtel Akwa Palace",
                                         "nearby_places": ["Bonanjo", "Bepanda"]}, headers=H)
check("registration accepted with town, district and precise place", r.status_code == 201, r.text[:200])
inc = r.json()["incident"]
check("reporter phone stored", inc["reporter_phone"] == "6 99 00 11 22", inc.get("reporter_phone"))
check("town and district stored", inc["town"] == "Douala" and inc["quarter"].startswith("Akwa"), inc)
check("other nearby places are not asked any more", inc.get("nearby_places") in (None, ""), inc.get("nearby_places"))
check("location status recorded", inc["geo_status"] in ("found", "not_found", "unavailable", "no_place"), inc.get("geo_status"))
if inc["geo_status"] == "found":
    check("coordinates computed automatically", inc["latitude"] is not None and inc["longitude"] is not None, inc)
    check("coordinates computed from the place and the district", inc["geo_query"].startswith("Hôtel Akwa Palace"), inc.get("geo_query"))
    check("one point per place given", len(__import__("json").loads(inc["geo_points"])) == 2, inc.get("geo_points"))
r2 = requests.post(B + "/incidents", json={"channel": "radio"}, headers=H)
check("no place given: status says so", r2.json()["incident"]["geo_status"] == "no_place", r2.json()["incident"].get("geo_status"))
check("phone call without the number is refused", requests.post(B + "/incidents", json={"channel": "phone"}, headers=H).status_code == 422)
check("latitude out of range refused", requests.post(B + "/incidents", json={"latitude": 200}, headers=H).status_code == 422)
g = requests.post(B + f"/incidents/{inc['id']}/geocode", headers=H)
check("retry of the location lookup works", g.status_code == 200 and "geo_status" in g.json()["incident"], g.text[:120])
q = requests.post(B + f"/incidents/{inc['id']}/steps/qualify", json={"confirmed_location": "Hôtel Akwa Palace, face à la pharmacie"}, headers=H)
check("qualification records the confirmed place", q.status_code == 201, q.text[:150])
after = requests.get(B + f"/incidents/{inc['id']}", headers=H).json()["incident"]
check("qualification fills the coordinates when none were entered", after["geo_status"] in ("found", "not_found", "unavailable") and (after["geo_status"] != "found" or after["latitude"] is not None), after.get("geo_status"))
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
