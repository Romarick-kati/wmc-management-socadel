"""Regression test: a work order always belongs to the incident on which it was created.

Two incidents are oriented through the API. In the browser, two work orders are created on the first
and one on the second. The database then confirms that each work order is linked to the right incident.
Usage: python e2e_work_order_isolation.py   (API on :8080, web app on :5173)
"""
import sys, subprocess, uuid, requests
from playwright.sync_api import sync_playwright
W = "http://127.0.0.1:5173"; B = "http://localhost:8080/api"; PWD = "Socadel@2026"
TAG = "iso" + uuid.uuid4().hex[:8]  # unique to this run: earlier runs do not affect the result

def sql(q):
    return subprocess.run(["mysql", "wmc_socadel", "-N", "-e", q], capture_output=True, text=True).stdout.strip()

def oriented(token, label):
    H = {"Authorization": f"Bearer {token}"}
    inc = requests.post(B + "/incidents", json={"channel": "radio", "location": label + " " + TAG, "town": "Douala", "quarter": "Akwa"}, headers=H).json()["incident_id"]
    for s, b in [("qualify", {"confirmed_location": "x"}), ("safety", {"level": "Level 2 — Low", "danger_people": "No Known Danger"}),
                 ("impact", {"level": "Level 2 — Low", "customers_affected": 5, "customers_band": "Faible"}), ("priority", {"priority": "P2"})]:
        requests.post(B + f"/incidents/{inc}/steps/{s}", json=b, headers=H)
    unit = requests.post(B + "/units", json={"name": "Unit " + label}, headers=H).json()["unit"]["id"]
    requests.post(B + f"/incidents/{inc}/steps/orient", json={"target_unit_id": unit}, headers=H)
    d = requests.get(B + f"/incidents/{inc}", headers=H).json()
    NUMS[inc] = (d.get("incident") or d)["incident_number"]
    return inc

NUMS = {}  # incident id -> number, read during the set up (one session per account: no second sign in later)
def number_of(inc):
    return NUMS[inc]

def create_wo(pg, inc, text):
    pg.goto(f"{W}/incidents/{inc}"); pg.wait_for_timeout(2200)
    pg.click('button:has-text("Traitement")'); pg.wait_for_timeout(600)
    pg.locator('a:has-text("Ordres de travail")').first.click(); pg.wait_for_timeout(700)
    pg.locator('a:has-text("Nouvel ordre de travail")').first.click(); pg.wait_for_timeout(900)
    pg.locator(f'button:has-text("{number_of(inc)}")').first.click(); pg.wait_for_timeout(900)  # step 1: this incident
    f = pg.locator("form").filter(has=pg.locator("textarea")).first
    f.locator("input").first.fill("Repair")  # the intervention type is free text
    f.locator("textarea").first.fill(text)
    f.locator("button.btn-primary").first.click(); pg.wait_for_timeout(1800)

token = requests.post(B + "/auth/login", json={"email": "operateur@socadel.local", "password": PWD}).json()["token"]
A = oriented(token, "Isolation A"); C = oriented(token, "Isolation B")
ok = True
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(W + "/"); pg.wait_for_selector("input[type=email]", timeout=15000)
    pg.fill("input[type=email]", "operateur@socadel.local"); pg.fill("input[type=password]", PWD); pg.click("button.btn-primary"); pg.wait_for_timeout(2500); pg.locator('button:has-text("FR")').first.click() if pg.locator('button:has-text("FR")').count() else None; pg.wait_for_timeout(300)
    create_wo(pg, A, f"{TAG} first on A")
    create_wo(pg, A, f"{TAG} second on A")
    create_wo(pg, C, f"{TAG} work on B")
    b.close()
a_count = sql(f"select count(*) from work_orders where incident_id={A} and deleted_at is null")
c_count = sql(f"select count(*) from work_orders where incident_id={C} and deleted_at is null")
misplaced = sql(f"select count(*) from work_orders where actions like '{TAG}%' and ((actions like '%on A' and incident_id<>{A}) or (actions like '%on B' and incident_id<>{C}) or (actions like '%work on B' and incident_id<>{C}))")
checks = [("two work orders on the first incident", a_count == "2", a_count), ("one work order on the second incident", c_count == "1", c_count), ("no work order on the wrong incident", misplaced == "0", misplaced)]
for name, good, val in checks:
    print(("PASS " if good else "FAIL ") + name + ("" if good else f" -> {val}"))
    ok = ok and good
sys.exit(0 if ok else 1)
