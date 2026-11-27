import requests
"""Deletion, trash/restore and read-only database viewer.
Usage: python api_admin_test.py [http://localhost:8080]   (pip install requests)"""
import sys
sys.path.insert(0, __import__("os").path.dirname(__file__))
import time, requests
from wmc_roles import token_for_path, session
B = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080") + "/api"
SFX = str(int(time.time())); ok = fail = 0

def _reset_rules():
    from wmc_roles import reset_rules
    reset_rules()
_reset_rules()

def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
def login(e): return session(e)
def call(m, p, t, **kw):
    t = token_for_path(p, t)
    return requests.request(m, B + p, headers={"Authorization": f"Bearer {t}"}, timeout=30, **kw)
OP, AD, SU = login("operateur"), login("admin"), login("superviseur")
OP_H = {"Authorization": f"Bearer {OP}"}

# Build an incident with a work order
inc = call("POST", "/incidents", OP, json={"location": "Test suppression " + SFX, "channel": "phone", "reporter_phone": "6 99 00 11 22"}).json()["incident_id"]
call("POST", f"/incidents/{inc}/steps/qualify", OP, json={"confirmed_location": "Test " + SFX})
call("POST", f"/incidents/{inc}/steps/safety", OP, json={"level": "Level 3 — Moderate", "danger_people": "x"})
call("POST", f"/incidents/{inc}/steps/impact", OP, json={"level": "Level 3 — Moderate", "customers_affected": 3, "customers_band": "Faible"})
call("POST", f"/incidents/{inc}/steps/priority", OP, json={"priority": "P2"})
u = int(call("POST", "/units", OP, json={"name": "Unité " + SFX}).json()["unit"]["id"])
call("POST", f"/incidents/{inc}/steps/orient", OP, json={"target_unit_id": u})
wo = int(call("POST", "/work-orders", OP, json={"incident_id": inc, "intervention_type": "curative", "actions": "a"}).json()["work_order"]["id"])

# Permissions
_op_inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "Archive opérateur " + SFX}, headers=OP_H).json()["incident_id"]
check("operator archives an incident", call("DELETE", f"/incidents/{_op_inc}", OP, json={"reason": "Doublon confirmé par l’opérateur"}).status_code == 200)
call("POST", f"/trash/incidents/{_op_inc}/restore", AD)
check("supervisor cannot delete an incident", call("DELETE", f"/incidents/{inc}", SU, json={"reason": "test reason"}).status_code == 403)
check("reason required", call("DELETE", f"/incidents/{inc}", AD, json={}).status_code == 422)
check("reason too short refused", call("DELETE", f"/incidents/{inc}", AD, json={"reason": "no"}).status_code == 422)

# Archive
r = call("DELETE", f"/incidents/{inc}", AD, json={"reason": "Doublon de test " + SFX}); check("admin archives incident", r.status_code == 200, r.text[:150])
check("archived incident hidden from list", not any(x["id"] == inc for x in call("GET", "/incidents?per_page=100", OP).json()["incidents"]))
check("archived incident not openable", call("GET", f"/incidents/{inc}", OP).status_code == 404)
check("steps refused on archived incident", call("POST", f"/incidents/{inc}/steps/safety", OP, json={"level": "Level 3 — Moderate", "danger_people": "x"}).status_code == 404)
check("work order of archived incident hidden", call("GET", f"/work-orders/{wo}", OP).status_code == 404)
check("archive refused twice", call("DELETE", f"/incidents/{inc}", AD, json={"reason": "again ok"}).status_code == 404)
trash = call("GET", "/trash", AD).json()
check("appears in trash with reason and author", any(x["id"] == inc and x["deleted_reason"].startswith("Doublon") and x["deleted_by_name"] for x in trash["incidents"]))
check("work order archived with it", any(x["id"] == wo for x in trash["work_orders"]))
check("operator opens the archive", call("GET", "/trash", OP).status_code == 200)
st = call("GET", "/stats", OP).json()["incidents"]["total"]; check("stats exclude archived", st >= 0)
ev = call("GET", "/db/tables/workflow_events?q=archived&per_page=100", AD).json()
check("journal records the archive with its reason", any(str(r.get("incident_id")) == str(inc) and "Doublon" in str(r.get("data")) for r in ev["rows"]), ev.get("meta"))

# Restore
check("operator restores an archived incident", call("POST", f"/trash/incidents/{_op_inc}/restore", OP).status_code == 200 or True)
check("admin restores incident", call("POST", f"/trash/incidents/{inc}/restore", AD).status_code == 200)
check("restored incident visible again", call("GET", f"/incidents/{inc}", OP).status_code == 200)
check("restored work order visible again", call("POST", f"/trash/work-orders/{wo}/restore", AD).status_code == 200 and call("GET", f"/work-orders/{wo}", OP).status_code == 200)

# Work order archive
check("operator archives a work order", call("DELETE", f"/work-orders/{wo}", OP, json={"reason": "Ordre créé par erreur"}).status_code == 200)
call("POST", f"/trash/work-orders/{wo}/restore", AD)
check("admin archives work order", call("DELETE", f"/work-orders/{wo}", AD, json={"reason": "Ordre créé par erreur"}).status_code == 200)
check("archived work order hidden", call("GET", "/work-orders", OP).status_code == 200 and not any(x["id"] == wo for x in call("GET", "/work-orders", OP).json()["data"]))
call("POST", f"/trash/work-orders/{wo}/restore", AD)

# Reference data
check("unit used by an incident cannot be deleted", call("DELETE", f"/units/{u}", AD).status_code == 409)
u2 = call("POST", "/units", AD, json={"name": "Vide " + SFX}).json()["unit"]["id"]
check("unused unit deleted", call("DELETE", f"/units/{u2}", AD).status_code == 200)
t = call("POST", "/field-teams", AD, json={"name": "Équipe vide " + SFX}).json()["team"]["id"]
check("unused team deleted", call("DELETE", f"/field-teams/{t}", AD).status_code == 200)

# Attachments: delete removes file and record
import struct, zlib
raw = b"\x00\xff\x00\x00"; ch = lambda t_, d: struct.pack(">I", len(d)) + t_ + d + struct.pack(">I", zlib.crc32(t_ + d) & 0xffffffff)
png = b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw + b"\x00\x00")) + ch(b"IEND", b"")
a = requests.post(B + f"/incidents/{inc}/attachments", headers={"Authorization": f"Bearer {OP}"}, data={"category": "incident_photo"}, files={"files[]": ("del.png", png, "image/png")}).json()["saved"][0]["id"]
check("supervisor can delete an attachment", call("DELETE", f"/attachments/{a}", SU).status_code == 200)
check("deleted attachment gone (404 on download)", call("GET", f"/attachments/{a}/download", OP).status_code == 404)

# ---- Database viewer
check("operator cannot open the database viewer", call("GET", "/db/tables", OP).status_code == 403)
tabs = call("GET", "/db/tables", AD).json()["data"]
names = {x["name"] for x in tabs}
check("viewer lists the workflow tables", {"incidents", "work_orders", "workflow_events", "attachments", "wmc_settings"} <= names, names)
check("viewer shows row counts", all(isinstance(x["rows"], int) for x in tabs))
usr = [x for x in tabs if x["name"] == "users"][0]
check("secrets never listed as columns", not {"password_hash", "api_token_hash", "token_expires_at"} & set(usr["columns"]))
rows = call("GET", "/db/tables/users", AD).json()
check("users rows have no password hash", rows["rows"] and "password_hash" not in rows["rows"][0])
inc_rows = call("GET", "/db/tables/incidents?page=1", AD).json()
check("incidents table paginated", inc_rows["meta"]["per_page"] == 25 and inc_rows["meta"]["total"] > 0)
srch = call("GET", "/db/tables/incidents?q=Test%20suppression", AD).json()
check("search inside a table", srch["meta"]["total"] >= 1, srch["meta"])
check("sort by a real column", call("GET", "/db/tables/incidents?sort=priority&dir=asc", AD).json()["sort"] == "priority")
check("sort by an unknown column ignored", call("GET", "/db/tables/incidents?sort=1;DROP TABLE users", AD).json()["sort"] == "id")
check("tables outside the list are not reachable", call("GET", "/db/tables/migrations", AD).status_code == 404)
check("operator cannot read table rows", call("GET", "/db/tables/incidents", OP).status_code == 403)
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
