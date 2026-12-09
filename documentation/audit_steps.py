"""Audit of every step: the server definition is read from Libraries/Workflow.php, a valid value is sent for each
required field, the steps are recorded in order on a new work order, and each step must save (201) and unlock the next.
Also checks that the screen (lib/steps.ts) names the same fields as the server.
Usage: python audit_steps.py (API running). Prints one line per step; exit 1 if any step fails."""
import re, sys, time, uuid, requests, os
from wmc_roles import session
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
B = "http://localhost:8080/api"
H = {"Authorization": f"Bearer {session('operateur')}"}
SFX = str(int(time.time()))
src = open(os.path.join(ROOT, "backend/app/Libraries/Workflow.php"), encoding="utf-8").read()
steps_src = open(os.path.join(ROOT, "frontend/src/lib/steps.ts"), encoding="utf-8").read()

def parse_server():
    out = {}
    for m in re.finditer(r"'([a-z_0-9]+)' => \['no' => '([^']+)', 'scope' => '([a-z_]+)', 'requires' => \[([^\]]*)\], 'fields' => \[(.*?)\n            \]\]", src, re.S):
        key, no, scope, req, body = m.groups()
        fields = {}
        for f in re.finditer(r"'([a-z_0-9]+)'\s*=>\s*\[([^\]]*)\]", body):
            name, spec = f.groups()
            t = re.search(r"'t' => '([a-z]+)'", spec); r = "'req' => true" in spec
            ins = re.search(r"'in' => \[([^\]]*)\]", spec)
            fields[name] = {"t": t.group(1) if t else "text", "req": r, "in": re.findall(r"'([^']*)'", ins.group(1)) if ins else None}
        out[key] = {"no": no, "scope": scope, "requires": re.findall(r"'([a-z_0-9]+)'", req), "fields": fields}
    return out

def value_for(name, f):
    if f["in"]: return f["in"][0]
    return {"bool": True, "dt": "2026-12-09 10:00", "int": 1}.get(f["t"], "Test " + SFX)

def post(path, body): return requests.post(B + path, json=body, headers=H)

def build(inc, wo, team):
    # the values the steps need to follow the process (times in order, the validation approved, the network changed)
    return {
        "planning": {"planned_start": "2026-12-09 08:00", "planned_end": "2026-12-09 12:00"},
        "team_designation": {"team_id": team},
        "arrival": {"arrival_status": "On site", "arrived_at": "2026-12-09 09:00", "area_secured": True},
        "t1": {"restored_at": "2026-12-09 10:00", "service_restored": "Fully Restored"},
        "t2": {"completed_at": "2026-12-09 11:00", "resolution": "Final", "returned_to_service": True},
        "field_report": {"actual_start": "2026-12-09 09:30", "actual_end": "2026-12-09 10:30", "work_summary": "Done", "team_signature": True},
        "wmc_validation": {"decision": "Approved", "comments": "Checked"},
        "network_decision": {"network_modified": True, "comment": "Pole changed"},
        "gtr_sheet": {"location": "Akwa", "assets": "Pole", "modified_data": "Pole replaced", "sheet_validated": True},
        "reference_update": {"sig_status": "Updated", "scada_status": "Updated", "dao_status": "Updated", "quality_checked": True},
        "wo_closure": {"final_check": True, "comments": "Closed"},
        "closure": {"comments": "Closed"},
        "blockage": {"blocked": False},
    }

def main():
    srv = parse_server()
    if not srv: print("no step definitions found"); return 1
    # the screen must name the same fields as the server
    screen = {}
    for m in re.finditer(r"  ([a-z_0-9]+): \{ key: '([a-z_0-9]+)', no: '([^']+)'.*?fields: \[(.*?)\] \}", steps_src, re.S):
        screen[m.group(2)] = {"no": m.group(3), "names": set(re.findall(r"(?:name: '|T\('|B\('|DT\(')([a-z_0-9]+)", m.group(4)))}
    bad = 0
    print(f"{'step':<22}{'no':<6}{'server':<8}{'screen':<8}result")
    # incident
    inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "AUD " + SFX, "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
    unit = requests.post(B + "/units", json={"name": "AUD " + SFX}, headers=H).json()["unit"]["id"]
    team = requests.post(B + "/field-teams", json={"name": "AUD " + SFX, "leader_name": "L"}, headers=H).json()["team"]["id"]
    vals = build(inc, None, team)
    def run(step, scope_id, body):
        return post(f"/{'incidents' if srv[step]['scope'] == 'incident' else 'work-orders'}/{scope_id}/steps/{step}", body)
    # incident steps first
    incident_values = {
        "qualify": {"confirmed_location": "Akwa"},
        "safety": {"level": "Level 2 — Low", "danger_people": "No Known Danger"},
        "impact": {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"},
        "priority": {"priority": "P2"},
    }
    for step in ["qualify", "safety", "impact", "priority"]:
        body = incident_values[step]
        r = run(step, inc, body)
        print(f"{step:<22}{srv[step]['no']:<6}{'':<8}{'':<8}{r.status_code} {'OK' if r.status_code==201 else r.text[:120]}")
        if r.status_code != 201: bad += 1
    r = post(f"/incidents/{inc}/steps/orient", {"target_unit_id": unit})
    print(f"{'orient':<22}{srv['orient']['no']:<6}{'':<8}{'':<8}{r.status_code} {'OK' if r.status_code==201 else r.text[:120]}")
    if r.status_code != 201: bad += 1
    created = post("/work-orders", {"incident_id": inc, "intervention_type": "Repair", "actions": "Audit " + SFX})
    if created.status_code != 201:
        print("work order not created:", created.status_code, created.text[:200]); return 1
    wo = int(created.json()["work_order"]["id"])
    order = ["preparation", "planning", "team_designation", "monitoring", "ccr", "departure", "arrival", "diagnosis", "blockage",
             "execution", "t1", "t2", "field_report", "wmc_validation", "network_decision", "gtr_sheet", "reference_update", "wo_closure"]
    for step in order:
        body = vals.get(step)
        if body is None:
            body = {n: value_for(n, f) for n, f in srv[step]["fields"].items() if f["req"]}
        r = post(f"/work-orders/{wo}/steps/{step}", body)
        sv = srv[step]["no"]; sc = screen.get(step, {}).get("no", "-")
        ok = r.status_code == 201
        names_ok = set(srv[step]["fields"]) <= screen.get(step, {}).get("names", set()) | {"comments"} if step in screen else False
        note = "" if names_ok or step not in screen else " fields differ from screen"
        print(f"{step:<22}{sv:<6}{sc:<8}{'':<8}{r.status_code} {'OK' if ok else r.text[:140].replace(chr(10),' ')}{note}")
        if not ok: bad += 1
        if step == "blockage" and ok:
            pass
    # the blockage path: "yes" holds the execution, the resumption (16a) releases it
    inc3 = requests.post(B + "/incidents", json={"channel": "radio", "location": "AUD3 " + SFX, "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
    for step in ["qualify", "safety", "impact", "priority"]:
        post(f"/incidents/{inc3}/steps/{step}", incident_values[step])
    post(f"/incidents/{inc3}/steps/orient", {"target_unit_id": unit})
    wo3 = int(post("/work-orders", {"incident_id": inc3, "intervention_type": "Repair", "actions": "Block " + SFX}).json()["work_order"]["id"])
    for step in ["preparation", "planning", "team_designation", "monitoring", "ccr", "departure", "arrival", "diagnosis"]:
        post(f"/work-orders/{wo3}/steps/{step}", vals.get(step) or {n: value_for(n, f) for n, f in srv[step]["fields"].items() if f["req"]})
    r1 = post(f"/work-orders/{wo3}/steps/blockage", {"blocked": True, "status": "Blocked", "reason": "Awaiting materials"})
    r2 = post(f"/work-orders/{wo3}/steps/execution", {"work_done": "x"})
    r3 = post(f"/work-orders/{wo3}/steps/blockage_resolved", {"reason": "Materials delivered"})
    r4 = post(f"/work-orders/{wo3}/steps/execution", {"work_done": "x"})
    print(f"{'blockage (yes)':<22}{'16':<6}{'':<8}{'':<8}{r1.status_code} {'OK' if r1.status_code==201 else r1.text[:120]}")
    print(f"{'execution held':<22}{'17':<6}{'':<8}{'':<8}{r2.status_code} {'OK (refused)' if r2.status_code==409 else 'FAIL: should be refused'}")
    print(f"{'resumption (16a)':<22}{'16a':<6}{'':<8}{'':<8}{r3.status_code} {'OK' if r3.status_code==201 else r3.text[:120]}")
    print(f"{'execution released':<22}{'17':<6}{'':<8}{'':<8}{r4.status_code} {'OK' if r4.status_code==201 else r4.text[:120]}")
    for r, ok_code in [(r1,201),(r3,201),(r4,201)]:
        if r.status_code != ok_code: bad += 1
    if r2.status_code != 409: bad += 1
    # closure of the incident and the rest
    for step, scope_id, body in [("closure", inc, vals["closure"]), ("kpi_archive", inc, {}), ("rex", inc, {"lessons_learned": "x"})]:
        r = run(step, scope_id, body)
        print(f"{step:<22}{srv[step]['no']:<6}{screen.get(step,{}).get('no','-'):<8}{'':<8}{r.status_code} {'OK' if r.status_code==201 else r.text[:140]}")
        if r.status_code != 201: bad += 1
    print(f"\nsteps defined on the server: {len(srv)} | failing: {bad}")
    return 1 if bad else 0

sys.exit(main())
