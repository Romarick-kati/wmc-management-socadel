"""Full WMC workflow driven through the real screens (French). Logs progress to stdout."""
import requests, time, sys
from playwright.sync_api import sync_playwright
B = 'http://localhost:8080/api'; W = 'http://127.0.0.1:5173'
SFX = str(int(time.time()))
def tok(e): return requests.post(B + '/auth/login', json={'email': e + '@socadel.local', 'password': 'Socadel@2026'}).json()['token']
A = tok('admin'); H = lambda t: {'Authorization': 'Bearer ' + t}
requests.put(B + '/settings/assessment.safety_levels', json={'value': ['S1', 'S2']}, headers=H(A))
requests.put(B + '/settings/assessment.impact_levels', json={'value': ['I1', 'I2']}, headers=H(A))
requests.put(B + '/settings/validation.checklist', json={'value': [{'id': 'photos', 'fr': 'Photos présentes', 'en': 'Photos present', 'required': True}]}, headers=H(A))
unit = requests.post(B + '/units', json={'name': 'Exploitation E2E ' + SFX, 'zone': 'Douala'}, headers=H(A)).json()['unit']['id']
team = requests.post(B + '/field-teams', json={'name': 'Équipe E2E ' + SFX, 'leader_name': 'Chef E2E'}, headers=H(A)).json()['team']['id']
print('setup ok unit', unit, 'team', team, flush=True)


ACCOUNT_FOR_STEP = {}
for _n in ['7','8','9','10','11','24','26']: ACCOUNT_FOR_STEP[_n] = 'superviseur'
for _n in ['12','13','14','15','16','17','18','19']: ACCOUNT_FOR_STEP[_n] = 'chef.equipe'
for _n in ['20','21']: ACCOUNT_FOR_STEP[_n] = 'operateur'

def switch(pg, account):
    """Signs out and signs in as another profile (one session per account, as in the application)."""
    pg.click('button[aria-haspopup="menu"]'); pg.click('[role=menuitem]:has-text("Déconnexion")'); pg.wait_for_selector('input[type=email]', timeout=15000)
    pg.fill('input[type=email]', account + '@socadel.local'); pg.fill('input[type=password]', 'Socadel@2026'); pg.click('button.btn-primary')
    pg.wait_for_selector('[role=group]', timeout=20000)
    pg.click('[role=group] button:has-text("FR")'); pg.wait_for_timeout(500)

def ok_msg(pg, timeout=6000):
    try:
        pg.wait_for_selector('text=Enregistré avec succès', timeout=timeout); return True
    except Exception:
        return False

def fill_form(form, skip_checkbox_names=()):
    for el in form.locator('input, textarea, select').all():
        tag = el.evaluate('e => e.tagName.toLowerCase()'); typ = (el.get_attribute('type') or '').lower()
        if tag == 'select':
            n = el.locator('option').count()
            if n > 1: el.select_option(index=1)
        elif tag == 'textarea':
            el.fill('Test E2E ' + SFX)
        elif typ == 'checkbox':
            el.check()
        elif typ == 'datetime-local':
            el.fill('2027-01-10T08:00')
        elif typ == 'number':
            el.fill('5')
        elif typ in ('text', ''):
            el.fill('Test ' + SFX)

def step(pg, no, title):
    btn = pg.locator(f'button.w-full:has-text("{title}")').first   # step headers only (not the tabs)
    btn.wait_for(timeout=8000)
    box = btn.locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]')
    if box.locator('form').count() == 0:
        btn.click(); pg.wait_for_timeout(250)
    form = box.locator('form')
    fill_form(form)
    form.locator('button.btn-primary').click()
    good = ok_msg(pg)
    print(f'  step {no} {title}: {"OK" if good else "FAILED"}', flush=True)
    pg.wait_for_timeout(400)
    return good

def pick_priority(pg, value):
    box = pg.locator('button:has-text("Priorité finale")').first.locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]')
    if box.locator('form').count() == 0:
        box.locator('button').first.click(); pg.wait_for_timeout(250)
    box.locator('select').first.select_option(value)
    box.locator('button.btn-primary').click()
    print(f'  step 4c Priorité {value}: {"OK" if ok_msg(pg) else "FAILED"}', flush=True)
    pg.wait_for_timeout(400)

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(W + '/'); pg.wait_for_selector('input[type=email]')
    pg.fill('input[type=email]', 'operateur@socadel.local'); pg.fill('input[type=password]', 'Socadel@2026'); pg.click('button.btn-primary')
    pg.wait_for_timeout(1200); pg.click('[role=group] button:has-text("FR")')
    print('operator logged in', flush=True)

    # 1. Registration (Step 2) through the form
    pg.goto(W + '/incidents'); pg.wait_for_timeout(700)
    pg.click('button:has-text("Nouvel incident")'); pg.wait_for_timeout(300)
    form = pg.locator('.fixed form').first
    form.locator('select').nth(0).select_option(index=1)   # channel
    form.locator('select').nth(1).select_option(index=1)   # source
    form.locator('input:not([type])').nth(0).fill('Client Omnisport ' + SFX)
    form.locator('input:not([type])').nth(1).fill('Omnisport, Douala ' + SFX)
    form.locator('textarea').first.fill('Poteau tombé sur la route — test E2E ' + SFX)
    form.locator('button.btn-primary').click()
    pg.wait_for_url('**/incidents/*', timeout=10000); pg.wait_for_timeout(900)
    inc_url = pg.url; inc_id = inc_url.split('?')[0].rstrip('/').split('/')[-1]
    num = pg.locator('h1').first.inner_text()
    print('registered', num, 'id', inc_id, flush=True)

    # 2. Assessment (3, 4a, 4b, 4c)
    pg.click('button:has-text("Qualification & cotation")'); pg.wait_for_timeout(300)
    step(pg, '3', 'Qualification de l’incident')
    step(pg, '4a', 'Cotation sécurité')
    step(pg, '4b', 'Cotation impact')
    pick_priority(pg, 'P1')
    # 3. Orientation (5)
    pg.click('button:has-text("Orientation")'); pg.wait_for_timeout(300)
    step(pg, '5', 'Orientation vers l’exploitation compétente')
    # 4. Work order (6)
    pg.click('button:has-text("Ordres de travail")'); pg.wait_for_timeout(300)
    pg.click('button:has-text("Créer un ordre de travail")'); pg.wait_for_timeout(300)
    m = pg.locator('.fixed form').first
    m.locator('input').first.fill('curative'); m.locator('textarea').first.fill('Remplacer le poteau ' + SFX)
    m.locator('button.btn-primary').click(); pg.wait_for_url('**/work-orders/*', timeout=10000); pg.wait_for_timeout(900)
    wo_id = pg.url.split('?')[0].rstrip('/').split('/')[-1]
    print('work order created id', wo_id, flush=True)

    # 5. Work order execution (7 -> 21), each step by the profile the documents assign to it
    current = 'operateur'
    steps = [('7', 'Préparation & organisation'), ('8', 'Planification de l’intervention'), ('9', 'Désignation de l’équipe terrain'),
             ('10', 'Suivi & pilotage'), ('11', 'Manœuvres & conduite du réseau'), ('12', 'Départ de l’équipe'), ('13', 'Arrivée sur site'),
             ('14', 'Diagnostic terrain'), ('15', 'Blocage ?'), ('15', 'Reprise après blocage'), ('16', 'Réalisation de l’intervention'),
             ('17', 'Rétablissement du service'), ('18', 'Réparation définitive'), ('19', 'Compte rendu terrain'),
             ('20', 'Validation WMC'), ('21', 'Le réseau a-t-il été modifié')]
    for no, title in steps:
        need = ACCOUNT_FOR_STEP[no]
        if need != current:
            switch(pg, need); current = need
            pg.goto(W + f'/work-orders/{wo_id}'); pg.wait_for_timeout(900)
        step(pg, no, title)

    # 6. Closure and experience feedback (24, 26) on the incident
    switch(pg, 'superviseur')
    pg.goto(W + f'/incidents/{inc_id}'); pg.wait_for_timeout(900)
    pg.click('button:has-text("Clôture & REX")'); pg.wait_for_timeout(300)
    step(pg, '24', 'Clôture')
    step(pg, '26', 'Retour d’expérience')

    # 7. Verify through the API
    st = requests.get(B + f'/incidents/{inc_id}', headers=H(A)).json()
    events = st['events']; keys = [e['step_key'] for e in events]
    print('final status', st['incident']['status'], 'priority', st['incident']['priority'], 'events', len(events), flush=True)
    print('GTR tasks', [t['task_number'] for t in st['network_tasks']], flush=True)
    print('steps recorded:', sorted(set(e['step_no'] for e in events if e['step_no'] != '0')), flush=True)

    # 8. Archive and trash (admin, same UI)
    ctx2 = b.new_context(viewport={'width': 1440, 'height': 900}); p2 = ctx2.new_page()
    p2.goto(W + '/'); p2.wait_for_selector('input[type=email]')
    p2.fill('input[type=email]', 'admin@socadel.local'); p2.fill('input[type=password]', 'Socadel@2026'); p2.click('button.btn-primary')
    p2.wait_for_timeout(1200); p2.click('[role=group] button:has-text("FR")')
    p2.goto(W + f'/incidents/{inc_id}'); p2.wait_for_timeout(900)
    p2.click('button:has-text("Archiver l’incident")'); p2.wait_for_timeout(300)
    p2.locator('.fixed textarea').first.fill('Test archivage E2E ' + SFX)
    p2.locator('.fixed button.btn-primary').click(); p2.wait_for_timeout(1500)
    print('after archive url', p2.url, flush=True)
    p2.goto(W + '/trash'); p2.wait_for_timeout(1200)
    print('in trash:', num in p2.inner_text('body'), flush=True)
    p2.screenshot(path='/tmp/f_trash.png')
    p2.goto(W + '/database'); p2.wait_for_timeout(900)
    p2.click('button:has-text("incidents")'); p2.wait_for_timeout(900)
    p2.fill('input[placeholder*="Rechercher"]', num); p2.wait_for_timeout(900)
    print('database search finds it:', num in p2.inner_text('body'), flush=True)
    p2.screenshot(path='/tmp/f_db.png')
    p2.goto(W + '/trash'); p2.wait_for_timeout(900)
    with p2.expect_response(lambda r: '/restore' in r.url and r.request.method == 'POST'):
        p2.locator('button:has-text("Restaurer")').first.click()
    p2.wait_for_timeout(500)
    A2 = tok('admin')  # the admin signed in again in the second browser session, which replaces the earlier token
    print('restored (in list again):', requests.get(B + f'/incidents/{inc_id}', headers=H(A2)).status_code == 200, flush=True)

    # 9. Screens of the main flow
    pg.goto(W + f'/incidents/{inc_id}'); pg.wait_for_timeout(900); pg.click('button:has-text("Historique")'); pg.wait_for_timeout(500)
    pg.screenshot(path='/tmp/f_history.png')
    pg.goto(W + '/network'); pg.wait_for_timeout(900); pg.screenshot(path='/tmp/f_network.png')
    print('page errors:', [e[:120] for e in errs[:4]], flush=True)
    b.close()
print('DONE', flush=True)
