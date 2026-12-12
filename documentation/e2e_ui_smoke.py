"""Browser smoke test of the main flow on the current screens.

Needs the API on http://localhost:8080 and the web app on http://127.0.0.1:5173.
Every step is confirmed in the database through the API, not only on the screen.
Usage: python e2e_ui_smoke.py
"""
import sys, time, requests
from playwright.sync_api import sync_playwright

API = "http://localhost:8080/api"; WEB = "http://127.0.0.1:5173"
PASSWORD = "Socadel@2026"
SFX = str(int(time.time()))
results = []

def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  -> {detail}"), flush=True)

def token(email):
    return requests.post(f"{API}/auth/login", json={"email": email, "password": PASSWORD}).json()["token"]

def events(tok, inc_id):
    d = requests.get(f"{API}/incidents/{inc_id}", headers={"Authorization": f"Bearer {tok}"}).json()
    return d.get("events", []), d

def sign_in(pg, email):
    pg.goto(f"{WEB}/"); pg.wait_for_selector("input[type=email]", timeout=15000)
    pg.fill("input[type=email]", email); pg.fill("input[type=password]", PASSWORD)
    pg.click("button.btn-primary"); pg.wait_for_timeout(2500); pg.locator('button:has-text("FR")').first.click() if pg.locator('button:has-text("FR")').count() else None; pg.wait_for_timeout(300)
    pg.evaluate("() => localStorage.setItem('wmc.lang','fr')"); pg.reload(); pg.wait_for_timeout(1500)

def png(path):
    import struct, zlib
    raw = b"\x00\xff\x00\x00"; ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw + b"\x00\x00")) + ch(b"IEND", b"") + path.encode())  # distinct file content per name

png("/tmp/smoke_a.png"); png("/tmp/smoke_b.png")

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1440, "height": 900}); pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)[:140]))

    sign_in(pg, "operateur@socadel.local")
    op = pg.evaluate("() => localStorage.getItem('wmc.token')")  # the browser session (one session per account)
    check("operator signs in and the overview opens", pg.locator("aside").count() > 0)

    # 1. registration
    pg.goto(f"{WEB}/incidents?new=1"); pg.wait_for_selector(".fixed form", timeout=10000); pg.wait_for_timeout(500)
    form = pg.locator(".fixed form").first
    form.locator("select").nth(0).select_option("phone")
    text = form.locator("input:not([type]):not([inputmode])")
    text.nth(0).fill("Smoke " + SFX); text.nth(1).fill("Akwa"); text.nth(2).fill("Smoke place")
    form.locator("input[inputmode=tel]").fill("6 99 00 11 22")
    form.locator("textarea").first.fill("Smoke test " + SFX)
    form.locator("button.btn-primary").last.click()
    pg.wait_for_url("**/incidents/*", timeout=15000); pg.wait_for_timeout(1500)
    inc_id = pg.url.split("?")[0].rstrip("/").split("/")[-1]
    evs, d = events(op, inc_id)
    check("registration recorded with status New", d["incident"]["status"] == "New", d["incident"].get("status"))

    # the incident must be rated and oriented before a work order can be created on it (process steps 2 to 5)
    number = events(op, inc_id)[1]["incident"]["incident_number"]
    for st, body in [("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}),
                     ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
        requests.post(f"{API}/incidents/{inc_id}/steps/{st}", json=body, headers={"Authorization": f"Bearer {op}"})
    unit = requests.post(f"{API}/units", json={"name": "Smoke unit " + SFX}, headers={"Authorization": f"Bearer {op}"}).json()["unit"]["id"]
    requests.post(f"{API}/incidents/{inc_id}/steps/orient", json={"target_unit_id": unit}, headers={"Authorization": f"Bearer {op}"})

    # 2. qualification in the process view
    pg.wait_for_selector("text=Traitement", timeout=10000); pg.click('button:has-text("Traitement")'); pg.wait_for_timeout(800)
    pg.click('aside button:has-text("Qualification de l’incident")'); pg.wait_for_timeout(700)
    q = pg.locator("section form").filter(has=pg.get_by_role("button", name="Enregistrer", exact=True)).first
    q.locator("input").first.fill("Carrefour Akwa " + SFX)
    q.locator("button.btn-primary").first.click(); pg.wait_for_timeout(1500)
    evs, _ = events(op, inc_id)
    check("qualification saved in the journal", any(e["step_key"] == "qualify" for e in evs))

    # 3. the rest of the assessment through the API (fast path)
    requests.post(f"{API}/incidents/{inc_id}/steps/safety", json={"level": "Level 2 — Low", "danger_people": "No Known Danger"}, headers={"Authorization": f"Bearer {op}"})
    requests.post(f"{API}/incidents/{inc_id}/steps/impact", json={"level": "Level 2 — Low", "customers_affected": 12, "customers_band": "Faible"}, headers={"Authorization": f"Bearer {op}"})
    requests.post(f"{API}/incidents/{inc_id}/steps/priority", json={"priority": "P2"}, headers={"Authorization": f"Bearer {op}"})
    unit = requests.post(f"{API}/units", json={"name": "Smoke unit " + SFX}, headers={"Authorization": f"Bearer {op}"}).json()["unit"]["id"]
    requests.post(f"{API}/incidents/{inc_id}/steps/orient", json={"target_unit_id": unit}, headers={"Authorization": f"Bearer {op}"})

    # 4. work order created inside the process
    pg.reload(); pg.wait_for_timeout(1200); pg.click('button:has-text("Traitement")'); pg.wait_for_timeout(600)
    pg.locator('a:has-text("Ordres de travail")').first.click(); pg.wait_for_timeout(700)
    pg.locator('a:has-text("Nouvel ordre de travail")').first.click(); pg.wait_for_timeout(900)
    pg.locator(f'button:has-text("{number}")').first.click(); pg.wait_for_timeout(900)  # step 1: choose the open incident
    wo_form = pg.locator("form").filter(has=pg.locator("textarea")).first
    wo_form.locator("input").first.fill("Repair")  # the intervention type is free text (document: \"Préciser le type d'intervention\")
    wo_form.locator("textarea").first.fill("Replace pole " + SFX)
    wo_form.locator("button.btn-primary").first.click(); pg.wait_for_timeout(1500)
    _, d = events(op, inc_id)
    check("work order created from the process", len(d.get("work_orders", [])) >= 1, d.get("work_orders"))

    # 5. attachments: two photos selected at once, both listed (the field report of the work order holds the upload)
    wo_id = d["work_orders"][0]["id"]
    pg.goto(f"{WEB}/work-orders/{wo_id}"); pg.wait_for_timeout(2500)
    card = pg.locator("#step-field_report")
    card.locator("button").first.click(); pg.wait_for_timeout(900)
    card.locator("input[type=file]").first.set_input_files(["/tmp/smoke_a.png", "/tmp/smoke_b.png"]); pg.wait_for_timeout(2500)
    att = requests.get(f"{API}/incidents/{inc_id}/attachments", headers={"Authorization": f"Bearer {op}"}).json()["data"]
    check("two photos uploaded and listed", len(att) >= 2, att)

    # 6. the operator archives the incident, and it appears in the archive
    pg.goto(f"{WEB}/incidents/{inc_id}"); pg.wait_for_timeout(1200)
    pg.click('button:has-text("Archiver")'); pg.wait_for_timeout(500)
    pg.locator("[role=dialog] textarea, .fixed textarea").first.fill("Doublon de test smoke " + SFX)
    pg.locator("[role=dialog] button.btn-primary, .fixed button.btn-primary").last.click(); pg.wait_for_timeout(2000)
    _, d = events(op, inc_id)
    check("operator archived the incident", d.get("incident") is None or d["incident"].get("deleted_at") is not None, d.get("incident"))
    pg.goto(f"{WEB}/trash"); pg.wait_for_timeout(1200)
    check("archive opens for the operator", "Archives" in pg.inner_text("body"))

    check("no script error during the run", not errors, errors[:3])
    b.close()

failed = [n for n, ok in results if not ok]
print(f"\n{len(results) - len(failed)} passed, {len(failed)} failed", flush=True)
sys.exit(1 if failed else 0)
