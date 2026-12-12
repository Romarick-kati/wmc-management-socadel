"""Blockage (step 16 and 16a) and the type of an attachment.
Blockage: the status and the reason exist only when a blockage is found; the resumption (16a) only after a Yes.
Attachment: the type follows the file (an image is a photo, another file is a document); a fake image is refused.
Usage: python api_blockage_and_type_test.py (API running)."""
import io, subprocess, sys, time, uuid, requests
from wmc_roles import session
from PIL import Image
B = "http://localhost:8080/api"; ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
H = {"Authorization": f"Bearer {session('operateur')}"}; SFX = str(int(time.time()))
def category_of(att_id):
    return subprocess.run(["mysql", "-uroot", "wmc_socadel", "-N", "-e", f"select category from attachments where id={int(att_id)}"], capture_output=True, text=True).stdout.strip()

def post(path, body): return requests.post(B + path, json=body, headers=H)
def work_order_at_diagnosis():
    inc = requests.post(B + "/incidents", json={"channel": "radio", "location": "BT " + SFX + str(uuid.uuid4())[:4], "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
    for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}),
                 ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
        post(f"/incidents/{inc}/steps/{s}", b)
    unit = requests.post(B + "/units", json={"name": "UB " + SFX + str(uuid.uuid4())[:6]}, headers=H).json()["unit"]["id"]
    post(f"/incidents/{inc}/steps/orient", {"target_unit_id": unit})
    wo = int(post("/work-orders", {"incident_id": inc, "intervention_type": "Repair", "actions": "B"}).json()["work_order"]["id"])
    tm = requests.post(B + "/field-teams", json={"name": "TB " + SFX + str(uuid.uuid4())[:6], "leader_name": "L"}, headers=H).json()["team"]["id"]
    for s, b in [("preparation", {"competencies_checked": True}), ("planning", {"planned_start": "2026-12-10 08:00", "planned_end": "2026-12-10 12:00"}),
                 ("team_designation", {"team_id": tm}), ("monitoring", {"follow_up": "RAS"}), ("ccr", {"consignation_required": False}),
                 ("departure", {"departure_confirmed": True}), ("arrival", {"arrival_status": "On site", "arrived_at": "2026-12-10 09:00", "area_secured": True}),
                 ("diagnosis", {"fault_location": "Pole"})]:
        post(f"/work-orders/{wo}/steps/{s}", b)
    return inc, wo

inc, wo = work_order_at_diagnosis()
r = post(f"/work-orders/{wo}/steps/blockage", {"blocked": False, "status": "Blocked"})
check("No blockage with a status is refused (no contradiction)", r.status_code == 422 and "status" in r.text, r.text[:160])
r = post(f"/work-orders/{wo}/steps/blockage", {"blocked": False, "reason": "Awaiting Materials"})
check("No blockage with a reason is refused", r.status_code == 422, r.status_code)
r = post(f"/work-orders/{wo}/steps/blockage", {"blocked": True, "reason": "Awaiting Materials"})
check("Yes without a status is refused", r.status_code == 422 and "status" in r.text, r.text[:160])
r = post(f"/work-orders/{wo}/steps/blockage", {"blocked": True, "status": "Blocked"})
check("Yes without a reason is refused", r.status_code == 422 and "reason" in r.text, r.text[:160])
r = post(f"/work-orders/{wo}/steps/blockage_resolved", {"resolution_notes": "x"})
check("resumption 16a is refused while there is no blockage", r.status_code == 409, r.status_code)
r = post(f"/work-orders/{wo}/steps/blockage", {"blocked": True, "status": "WaitingResource", "reason": "Awaiting Materials", "responsible": "Jean", "expected_action": "Truck tomorrow"})
check("Yes with status, reason and action is recorded", r.status_code == 201, r.text[:160])
r = post(f"/work-orders/{wo}/steps/execution", {"work_done": "x"})
check("execution is held while the blockage is open", r.status_code == 409, r.status_code)
r = post(f"/work-orders/{wo}/steps/blockage_resolved", {"resolution_notes": "Materials delivered"})
check("resumption 16a after a Yes is recorded", r.status_code == 201, r.text[:160])
r = post(f"/work-orders/{wo}/steps/execution", {"work_done": "x"})
check("execution opens after the resumption", r.status_code == 201, r.text[:160])

# a second work order with No: the resumption is not needed, the blockage details are not sent
inc2, wo2 = work_order_at_diagnosis()
r = post(f"/work-orders/{wo2}/steps/blockage", {"blocked": False})
check("No blockage is recorded without any detail", r.status_code == 201, r.text[:160])
r = post(f"/work-orders/{wo2}/steps/blockage_resolved", {"resolution_notes": "x"})
check("resumption 16a is refused after a No (not required)", r.status_code == 409, r.status_code)

# attachment types: a Word file sent as a photo is a document; a real image is a photo; a fake image is refused
buf = io.BytesIO(); Image.new("RGB", (8, 8), (10, 90, 150)).save(buf, "PNG")
docx = b"PK\x03\x04 test word document content"
r = requests.post(B + f"/incidents/{inc}/attachments", headers=H, data={"category": "incident_photo"}, files=[("files[]", ("Rapport.docx", docx, "application/octet-stream"))])
saved = r.json().get("saved", [])
check("a Word file sent as a photo is stored as a document", bool(saved) and category_of(saved[0]["id"]) == "document", r.text[:200])
r = requests.post(B + f"/incidents/{inc}/attachments", headers=H, data={"category": "incident_photo"}, files=[("files[]", ("Photo.png", buf.getvalue(), "image/png"))])
saved = r.json().get("saved", [])
check("a real image sent as a photo stays a photo", bool(saved) and category_of(saved[0]["id"]) == "incident_photo", r.text[:200])
r = requests.post(B + f"/incidents/{inc}/attachments", headers=H, data={"category": "incident_photo"}, files=[("files[]", ("Fake.png", b"not an image at all", "image/png"))])
rej = r.json().get("rejected", [])
check("a fake image named .png is refused", bool(rej) and rej[0].get("reason") == "content_mismatch", r.text[:200])
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
