"""Chooses the right profile for each workflow step (CDC §13.3 / §13.4).
Steps 7 to 11 (Exploitation, CCR) have no profile in the documents: the supervisor account is used
PROVISIONALLY, as in backend/app/Libraries/Access.php."""
import re, requests

BASE = "http://localhost:8080/api"
ACCOUNT = {
    "operator": "operateur", "supervisor": "superviseur", "leader": "chef.equipe",
    "technician": "technicien", "network": "referentiel", "admin": "admin",
}
STEP_ROLE = {k: "operator" for k in [
    "qualify", "safety", "impact", "priority", "orient", "preparation", "planning", "team_designation", "monitoring", "ccr",
    "departure", "arrival", "diagnosis", "blockage", "blockage_resolved", "execution", "t1", "t2", "field_report",
    "wmc_validation", "network_decision", "closure", "rex"]}
_cache = {}

def token(role):
    if role not in _cache:
        r = requests.post(BASE + "/auth/login", json={"email": ACCOUNT[role] + "@socadel.local", "password": "Socadel@2026"})
        _cache[role] = r.json()["token"]
    return _cache[role]

def token_for_step(key):
    return token(STEP_ROLE[key])

def token_for_path(path, default):
    m = re.search(r"/steps/(\w+)$", path)
    if m and m.group(1) in STEP_ROLE:
        return token_for_step(m.group(1))
    if path.startswith("/network-tasks"):
        return token("network")   # steps 22-23: network reference manager only
    return default

ACCOUNT_OF_EMAIL = {v: k for k, v in ACCOUNT.items()}

def session(prefix):
    """One token per account for the whole test run: the system keeps a single session per user,
    so logging in again would silently invalidate the token already in use."""
    role = ACCOUNT_OF_EMAIL.get(prefix)
    if role is None:
        raise KeyError(prefix)
    return token(role)

STEP_KEYS = list(STEP_ROLE.keys())

def reset_rules():
    """Documented defaults: no levels, no checklist, the operator performs every step (no delegation)."""
    a = token("admin")
    h = {"Authorization": f"Bearer {a}"}
    levels = ["Level 1 — Negligible", "Level 2 — Low", "Level 3 — Moderate", "Level 4 — High", "Level 5 — Critical"]
    fieldinfo = ["On-site observation", "Customer call", "Field team report", "CCR information", "Other"]
    rules = [("assessment.safety_levels", levels), ("assessment.impact_levels", levels), ("assessment.field_information", fieldinfo), ("validation.checklist", []),
             ("priority.matrix", {}), ("intervention.transitions", {}),
             ("workflow.step_roles", {k: ["wmc_operator"] for k in STEP_KEYS})]
    for k, v in rules:
        requests.put(BASE + f"/settings/{k}", json={"value": v}, headers=h)

def delegate(step, roles):
    """Administrator hands a step to the given profiles (used by the delegation test)."""
    a = token("admin")
    h = {"Authorization": f"Bearer {a}"}
    cur = {k: ["wmc_operator"] for k in STEP_KEYS}
    cur[step] = roles
    return requests.put(BASE + "/settings/workflow.step_roles", json={"value": cur}, headers=h)
