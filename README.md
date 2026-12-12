# WMC — Work Management Center (SOCADEL)

Web platform that follows an electrical network incident from reception to closure: 26 steps in five
phases, role-based responsibilities, work orders, field reports, validation, archive, and reporting.

- **Backend:** PHP 8 with CodeIgniter 4, MySQL / MariaDB (`backend/`)
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Leaflet, Recharts (`frontend/`)
- **Tests:** Python scripts that call the API and drive the browser (`documentation/`)

## Requirements

- PHP 8.2+ with the `intl`, `mbstring`, `curl`, `fileinfo` and `mysqli` extensions, and Composer
- MySQL 8 or MariaDB 10.4+ (XAMPP works)
- Node.js 20+ and npm
- Python 3.10+ (only for the test scripts)

## First start

1. **Database.** Create an empty database (`documentation/create_database.sql`).
2. **Backend configuration.** Copy `backend/.env.example` to `backend/.env` and set the database
   user and password. `backend/.env` is never committed.
3. **Backend.**
   ```bash
   cd backend
   composer install
   php spark migrate
   php spark db:seed UserSeeder
   php spark serve --port 8080
   ```
4. **Frontend.**
   ```bash
   cd frontend
   npm install
   npm run dev          # http://localhost:5173
   ```

## Demonstration accounts

All accounts are created by `UserSeeder` with the password in `wmc.seedPassword`
(default `Socadel@2026`). **Change these passwords before any real use.**

| Account | Role |
|---|---|
| admin@socadel.local | Administrator: settings, responsibilities, database view, permanent deletion |
| operateur@socadel.local | WMC Operator: performs the process by default, archives |
| superviseur@socadel.local | WMC Supervisor |
| referentiel@socadel.local | Network reference manager (GTR) |
| chef.equipe@socadel.local | Team leader |
| technicien@socadel.local | Field technician |

Who performs each step is set by the administrator in *Settings → Responsibilities per step*.
The operator performs every step until a profile is ticked for it.

## Tests

With the API running on port 8080 (and the frontend on port 5173 for the browser test):

```bash
cd documentation
python api_smoke_test.py
python api_extension_test.py
python api_admin_test.py
python api_reception_test.py
python api_geocoding_test.py
python api_time_duplicates_test.py
python api_duplicates_auto_test.py
python api_edit_place_test.py
python api_archive_compare_test.py
python api_travel_test.py          # travel estimate with traffic; hand placement of the incident
python api_auto_travel_test.py     # automatic arrival time from the team base (no manual input)
python api_validation_loop_test.py # WMC validation: correction, resubmission, approval
python api_steps_21_26_test.py     # network decision, network reference update, closure, KPIs, feedback
python api_blockage_team_files_test.py # blockage both ways; repeated team sends; same file once per folder
python api_policy_test.py          # folder limits set by the administrator; GTR save by the operator; blockage on hold
python api_rejections_test.py      # refusals: comment mandatory, work blocked until corrected, status follows
python api_conversion_test.py      # TIFF photos converted to JPEG on upload (needs ImageMagick)
python api_steps_21_26_test.py     # steps 21 to 27 as in the process document (sheet, reference, closure, indicators, feedback)
python api_time_order_test.py      # an end time is after its start (same day or another day); a fault time is not after its reception
python e2e_work_order_isolation.py  # browser: work orders always belong to the incident they were created on
python e2e_ui_smoke.py        # browser: main flow on the current screens (sign-in, registration,
                               # qualification, work order, photos, archive)
```

The tests write data to the database they are pointed at. Use a test database, not production.

## Repository layout

```
backend/            API (CodeIgniter 4): controllers, libraries (workflow rules), migrations
frontend/           web application (React)
documentation/      test scripts, English guides, and fr/ (French project documents)
```

## Important conventions

- **Times.** Every timestamp is stored in UTC. Screens show it in the time zone of the device.
- **Provisional rules.** Rules the documents do not yet define are marked *provisional* in Settings
  (for example the duplicate radius and window, and the proposed criticality levels). Confirm them with
  the client before relying on them.
- **Translations.** All visible text lives in `frontend/src/i18n/translations.ts` (French and English,
  identical keys). Do not hard-code visible text in components.
- **Choice lists.** Lists from the process document are in `frontend/src/lib/lists.ts`.
- **Automatic positions.** The incident position and the team base are calculated by the system from their names
  (OpenStreetMap). This needs internet access on the server. If it is unavailable, the record says why, and the
  operator can place the point on the map (optional).
- **Travel estimate.** Without a routing server (`travel.routing_url`), the arrival time uses the straight-line
  distance x road factor, at an average speed adjusted for the traffic windows (Douala time). Live traffic needs a
  routing or traffic service with an account; it is not included. All travel settings are provisional: calibrate them.
- **Criticality levels.** The five levels of the safety and impact ratings are *proposed* values, kept in
  Settings until the client confirms them. A level is required once a list is defined.

See `UPGRADE.md` when moving from an earlier version, and `documentation/README.md` for the guides.

## Contributing

1. Create a branch from `main`: `git checkout -b feature/short-name`.
2. Run the API and browser tests above before opening a merge request.
3. Keep secrets, uploaded files and logs out of commits (see `.gitignore`).
4. Open a merge request to `main` with a clear description of the change.

## Team guide

The team guide, with the logic, the steps, the database, the screens, the code, the users and the troubleshooting, is in `documentation/team/GUIDE_EQUIPE_WMC.md`.
The text key check is `documentation/check_text_keys.py`.

## Step audit

`documentation/audit_steps.py` reads every step from the server definitions, sends valid values in the order of the process,
and reports each step (saved or refused). Run it after any change to the steps: `python audit_steps.py`.

## Calculations and users

`documentation/team/CALCULS_ET_UTILISATEURS.md` explains every figure (indicators of step 26, feedback step 27, travel distance and time, traffic),
the provisional rules, where each one is written, and how the user accounts are created.
The road route test is `documentation/api_travel_route_test.py` (it uses a stand-in routing server on this machine).
