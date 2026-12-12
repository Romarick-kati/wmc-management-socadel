"""Travel estimate and hand placement of the incident. Usage: python api_travel_test.py (API running)."""
import sys, time, requests
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}
inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "Travel " + str(int(time.time()))}, headers=H).json()["incident_id"]
r = requests.post(B + f"/incidents/{inc}/travel", json={"from_lat": 4.05, "from_lng": 9.70}, headers=H)
check("no travel estimate without an incident position", r.status_code == 409, r.status_code)
check("position saved by hand", requests.post(B + f"/incidents/{inc}/position", json={"latitude": 4.0700, "longitude": 9.7450}, headers=H).status_code == 200)
check("coordinates out of range refused", requests.post(B + f"/incidents/{inc}/position", json={"latitude": 200, "longitude": 9}, headers=H).status_code == 422)
check("team position required", requests.post(B + f"/incidents/{inc}/travel", json={"from_lat": "x", "from_lng": 9}, headers=H).status_code == 422)
off = requests.post(B + f"/incidents/{inc}/travel", json={"from_lat": 4.05, "from_lng": 9.70, "depart_at": "2026-12-02T11:00:00Z"}, headers=H).json()["data"]   # 12:00 Douala
peak = requests.post(B + f"/incidents/{inc}/travel", json={"from_lat": 4.05, "from_lng": 9.70, "depart_at": "2026-12-02T06:30:00Z"}, headers=H).json()["data"]  # 07:30 Douala
check("off-peak uses the normal speed", off["traffic_multiplier"] == 1.0, off)
check("morning peak applies the traffic multiplier", peak["traffic_multiplier"] < 1.0, peak)
check("peak trip takes longer than the same trip off-peak", peak["duration_min"] > off["duration_min"], (off, peak))
check("the method is reported honestly (road network when the routing server answers, otherwise the estimate)", off["method"] in ("estimate", "road_network"), off["method"])
if off["method"] == "estimate":
    check("estimate distance is the straight line times the road factor", abs(off["distance_km"] - off["straight_line_km"] * 1.35) < 0.02, off)
else:
    check("road distance is the distance given by the routing server", off["distance_km"] > 0, off)
from datetime import datetime, timedelta
dep = datetime.strptime("2026-12-02 06:30:00", "%Y-%m-%d %H:%M:%S")
check("arrival = departure + duration", datetime.strptime(peak["eta_utc"], "%Y-%m-%d %H:%M:%S") == dep + timedelta(minutes=peak["duration_min"]), peak["eta_utc"])
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
