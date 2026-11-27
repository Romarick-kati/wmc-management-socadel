# Upgrading an existing installation

Follow these steps when moving a deployed WMC installation to the current version.
Your data is kept: nothing in this procedure erases the database.

## 1. Back up first
Export the database (for example with phpMyAdmin or `mysqldump`) and keep a copy of `backend/.env`.

## 2. Update the code
- Git: `git pull origin main`
- Archive: unzip the new package over the project, keeping your `backend/.env`.

## 3. Backend
```bash
cd backend
composer install
php spark migrate
```
New migrations add: reporter phone, town and district, coordinates history, occurrence date,
duplicate link, the automatic duplicate flag, access requests, and database indexes.

## 4. Frontend
```bash
cd frontend
npm install
npm run build        # or: npm run dev
```

## 5. Check the settings
Open *Settings* as the administrator and review:
- **Criticality levels** (safety and impact): proposed values are provided. A level is required once a list is defined.
- **Field information sources**: proposed values are provided.
- **Responsibilities per step**: the operator performs every step by default.
- **Duplicate radius and window**: provisional (100 m and 30 days).

## 6. Check the times
Times are stored in UTC and shown in the time zone of each device. Records created before this
version keep the times they were stored with; check one recent record against your clock.

## 7. Run the tests (on a test database, not production)
```bash
cd documentation
python api_smoke_test.py
python e2e_ui_smoke.py
```

## Known differences from older versions
- Archiving is open to the operator; permanent deletion stays with the administrator.
- Validation decisions use the document's values: Pending Review, Approved, Rejected, Requires Correction.
- Step records made in older versions keep their stored values.
