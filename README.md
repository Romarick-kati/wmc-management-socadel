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
python e2e_ui_flow.py          # browser: the full 26-step flow
```

The tests write data to the database they are pointed at. Use a test database, not production.

## Repository layout

```
backend/            API (CodeIgniter 4): controllers, libraries (workflow rules), migrations
frontend/           web application (React)
documentation/      test scripts and project documents (process, roles, coverage, field guide)
```

## Important conventions

- **Times.** Every timestamp is stored in UTC. Screens show it in the time zone of the device.
- **Provisional rules.** Rules the documents do not yet define are marked *provisional* in Settings
  (for example the duplicate radius and window, and the proposed criticality levels). Confirm them with
  the client before relying on them.
- **Translations.** All visible text lives in `frontend/src/i18n/translations.ts` (French and English,
  identical keys). Do not hard-code visible text in components.
- **Choice lists.** Lists from the process document are in `frontend/src/lib/lists.ts`.

## Contributing

1. Create a branch from `main`: `git checkout -b feature/short-name`.
2. Run the API and browser tests above before opening a merge request.
3. Keep secrets, uploaded files and logs out of commits (see `.gitignore`).
4. Open a merge request to `main` with a clear description of the change.
