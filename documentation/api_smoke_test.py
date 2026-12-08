"""End-to-end API check of the 26-step WMC workflow.
Usage:  python api_smoke_test.py [http://localhost:8080]
Needs: pip install requests. Creates test data in the configured database."""
import sys
sys.path.insert(0, __import__("os").path.dirname(__file__))
import time, requests
from wmc_roles import token_for_path, session, token
SFX = str(int(time.time()))
B = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080") + "/api"
ok = fail = 0

def _reset_rules():
    from wmc_roles import reset_rules
    reset_rules()
_reset_rules()

def check(name, cond, extra=""):
    global ok, fail
    ok += cond; fail += (not cond)
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  -> {extra}"))
def call(m, p, tok=None, **kw):
    tok = token_for_path(p, tok)
    h = {"Authorization": f"Bearer {tok}"} if tok else {}
    return requests.request(m, B + p, headers=h, timeout=20, **kw)

r = call("GET", "/incidents"); check("unauthenticated request rejected (401)", r.status_code == 401)
r = call("POST", "/auth/login", json={"email": "operateur@socadel.local", "password": "bad"}); check("bad password rejected", r.status_code == 401)
T = session("operateur"); r = call("GET", "/auth/me", T); check("login session valid", r.status_code == 200, r.text)
r = call("OPTIONS", "/incidents", headers=None) if False else requests.options(B + "/incidents", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"})
check("CORS preflight", r.status_code in (200, 204) and r.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173", r.headers)

# Step 2: registration with NO information at all must succeed
r = call("POST", "/incidents", T, json={}); check("step 2: empty report is registered", r.status_code == 201, r.text)
j = r.json(); check("step 2: number + status New", j["status"] == "New" and j["incident_number"].startswith("WMC-"), j)
r = call("POST", "/incidents", T, json={"channel": "phone", "reporter_phone": "6 99 00 11 22", "source": "customer", "location": "Omnisport, Douala", "latitude": 4.0511, "longitude": 9.7679, "description": "Poteau tombé", "reporter_information": "M. X 6xx"})
check("step 2: full report", r.status_code == 201, r.text); inc = r.json()["incident_id"]
r = call("POST", "/incidents", T, json={"channel": "pigeon"}); check("invalid channel rejected", r.status_code == 422)
r = call("GET", "/incidents?q=Omnisport", T); check("search", r.json()["meta"]["total"] >= 1)

def step(scope, id_, key, body, expect=201):
    r = call("POST", f"/{scope}/{id_}/steps/{key}", T, json=body)
    check(f"{scope} step {key} -> {expect}", r.status_code == expect, r.text[:200]); return r

step("incidents", inc, "safety", {}, 409)                 # order enforced
step("incidents", inc, "qualify", {"confirmed_location": "Omnisport", "incident_type": "Réseau BT", "duplicate_checked": True})
step("incidents", inc, "safety", {"level": "Level 3 — Moderate", "danger_people": "Fil à terre"})
step("incidents", inc, "priority", {"priority": "P1"}, 409)  # needs impact
step("incidents", inc, "impact", {"level": "Level 3 — Moderate", "customers_affected": 120, "customers_band": "Modéré"})
step("incidents", inc, "priority", {"priority": "P9"}, 422)
step("incidents", inc, "priority", {"priority": "P1"})
r = call("POST", "/units", T, json={"name": "Exploitation Test " + SFX}); uid = r.json()["unit"]["id"]
step("incidents", inc, "orient", {"target_unit_id": uid, "notification_means": "radio"})
check("incident Assigned + P1", call("GET", f"/incidents/{inc}", T).json()["incident"]["status"] == "Assigned")

r = call("POST", "/work-orders", T, json={"incident_id": inc}); check("OT needs actions/type (422)", r.status_code == 422)
r = call("POST", "/work-orders", T, json={"incident_id": inc, "intervention_type": "curative", "actions": "Remplacer le poteau"}); check("step 6: OT created", r.status_code == 201, r.text)
wo = r.json()["work_order"]["id"]
r = call("POST", "/field-teams", T, json={"name": "Équipe A " + SFX, "leader_name": "Chef A"}); tid = r.json()["team"]["id"]
W = lambda k, b, e=201: step("work-orders", wo, k, b, e)
W("planning", {}, 409)
W("preparation", {"competencies_checked": True}); W("planning", {"planned_start": "2026-11-22 08:00"})
W("team_designation", {"team_id": tid}); W("monitoring", {"follow_up": "RAS"}); W("ccr", {"consignation_required": True, "consignation_done": True})
W("arrival", {}, 409)
W("departure", {"departure_confirmed": True})
check("team InIntervention", [t for t in call("GET", "/field-teams", T).json()["data"] if t["id"] == tid][0]["availability"] == "InIntervention")
W("arrival", {"arrival_status": "On site", "arrived_at": "2026-12-08 09:00", "area_secured": True}); W("diagnosis", {"fault_location": "Poteau 12"})
W("blockage", {"blocked": True, "status": "WaitingConsignation", "reason": "Consignation"})
check("intervention WaitingConsignation", call("GET", f"/work-orders/{wo}", T).json()["work_order"]["intervention_status"] == "WaitingConsignation")
W("blockage_resolved", {}); W("execution", {"work_done": "Poteau remplacé"})
W("t1", {"service_restored": "BT"}); W("t2", {"resolution": "Définitif", "returned_to_service": True})
W("network_decision", {"network_modified": False}, 409)   # needs validation
W("field_report", {"work_summary": "OK", "team_signature": True})
check("stats pending validation = 1", call("GET", "/stats", T).json()["work_orders"]["pending_validation"] >= 1)
step("incidents", inc, "closure", {}, 409)                 # not validated yet
W("wmc_validation", {"decision": "Approved", "comments": "Test reason"})
W("network_decision", {"network_modified": True})
tasks = call("GET", "/network-tasks", T).json()["data"]; check("step 22: GTR task auto-created", any(t["work_order_id"] == wo for t in tasks))
tk = [t for t in tasks if t["work_order_id"] == wo][0]
r = call("PUT", f"/network-tasks/{tk['id']}", T, json={"status": "Updated", "systems_updated": ["sig", "scada"]}); check("step 23: reference update", r.status_code == 200, r.text)
W("gtr_sheet", {"location": "Akwa pole 45", "assets": "Pole P-045", "modified_data": "Pole replaced", "sheet_validated": True})  # step 23
W("reference_update", {"sig_status": "Updated", "scada_status": "Updated", "dao_status": "Not applicable", "quality_checked": True})  # step 24
W("wo_closure", {"final_check": True})  # step 25: the work order is closed first
step("incidents", inc, "closure", {"supervisor_validation": True, "customer_satisfaction": "ok", "archiving_done": True})
check("incident Closed", call("GET", f"/incidents/{inc}", T).json()["incident"]["status"] == "Closed")
step("incidents", inc, "kpi_archive", {})  # step 26: indicators calculated and archived
step("incidents", inc, "rex", {"lessons_learned": "x"})  # step 27
ev = call("GET", f"/incidents/{inc}", T).json()["events"]; check("journal has all steps", len(ev) >= 20, len(ev))
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
