# Documentation

## In English
- `ROLES_ET_DELEGATION.md` — who performs each step, and how the administrator delegates
- `TRANSLATION_KEYS.md` — every translation key, in French and English

## In French (project documents for SOCADEL / Eneo)
Located in `fr/`:
- `AUDIT.md` — audit and corrections
- `CLES_TRADUCTION.md` — translation keys guide
- `COUVERTURE_CDC.md` — coverage of the requirements specification
- `GUIDE_SAISIE.md` — field-by-field guide
- `POINTS_A_CONFIRMER.md` — points to confirm with the client
- `ROLES_WMC.md` — roles and sources
- `TRACABILITE.md` — traceability

## Tests
- `api_*.py` — API test suites (see the root README)
- `e2e_ui_smoke.py` — browser smoke test on the current screens
- `wmc_roles.py` — shared test helper (accounts, step responsibilities, rule defaults)
- `mock_geocoder.py` — local stand-in for the location service, for tests without internet
- `legacy/` — the earlier French browser test, kept for reference only
