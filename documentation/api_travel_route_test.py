"""Road distance from a routing server (OSRM). A stand-in OSRM answers on localhost, the routing address is set to it
through Settings, and the travel estimate must then report the road distance and the method 'road_network'.
The routing address is restored afterwards. Usage: python api_travel_route_test.py (API running)."""
import json, sys, threading, time, requests
from http.server import BaseHTTPRequestHandler, HTTPServer
from wmc_roles import session
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
class Osrm(BaseHTTPRequestHandler):
    def do_GET(self):
        body = json.dumps({"code": "Ok", "routes": [{"distance": 12345.6, "duration": 1800}]}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass
srv = HTTPServer(("127.0.0.1", 5999), Osrm); threading.Thread(target=srv.serve_forever, daemon=True).start()
ADM = {"Authorization": f"Bearer {session('admin')}"}; OP = {"Authorization": f"Bearer {session('operateur')}"}
old = requests.get(B + "/settings", headers=ADM).json()
def current():
    d = requests.get(B + "/settings", headers=ADM).json()
    rows = d.get("data", d) if isinstance(d, dict) else d
    for r in rows:
        if r.get("key") == "travel.routing_url" or r.get("setting_key") == "travel.routing_url":
            return r.get("value")
    return None
before = current()
r = requests.put(B + "/settings/travel.routing_url", json={"value": "http://127.0.0.1:5999"}, headers=ADM)
check("administrator sets the routing server", r.status_code == 200, r.text[:160])
inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "Route " + str(int(time.time()))}, headers=OP).json()["incident_id"]
requests.post(B + f"/incidents/{inc}/position", json={"latitude": 4.0700, "longitude": 9.7450}, headers=OP)
t = requests.post(B + f"/incidents/{inc}/travel", json={"from_lat": 4.05, "from_lng": 9.70, "depart_at": "2026-12-02T11:00:00Z"}, headers=OP).json()["data"]
check("the method is the road network", t["method"] == "road_network", t)
check("the road distance is the routing server's distance (12.35 km)", abs(t["distance_km"] - 12.35) < 0.01, t["distance_km"])
check("the straight line is still reported", t["straight_line_km"] > 0, t)
check("the time is the routing time at the traffic of the moment", t["duration_min"] >= 30, t["duration_min"])
requests.put(B + "/settings/travel.routing_url", json={"value": before or ""}, headers=ADM)
srv.shutdown()
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
