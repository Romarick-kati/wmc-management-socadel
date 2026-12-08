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

## Pictures in TIFF and HEIC (phone photos)

Browsers cannot show TIFF and HEIC pictures, so the server converts them to JPEG when they are uploaded.
This needs ImageMagick on the server (the `magick` or `convert` command, with HEIC support).

- Install ImageMagick (version 7 or 6) and check with `magick -version` (or `convert -version`).
- Without ImageMagick the files are still accepted and kept as they are; the preview then says the format
  cannot be shown and offers the download.
- The converted JPEG replaces the original file in the attachments.

## Steps 21 to 27 aligned with the process document (latest version)

The step numbers now follow the latest process document: validation is step 21, the network decision is step 22,
the network reference sheet is step 23, the reference update is step 24, the closure of work orders and of the
incident is step 25, the indicators and archive are step 26, and the experience feedback is step 27.

- Events already recorded keep the step number they were recorded with. New events use the new numbers.
- Incidents closed before this change stay closed. Their work orders are not changed.
- Closing an incident now requires each of its work orders to be closed first (step 25, work order).
- A network change needs the reference sheet (step 23) and a complete reference update (step 24) before the work order closes.
- Step 7 (point of transition) is still marked "to be confirmed" in the document and is not implemented.
- The SLA values are not in the document: they are shown as "to be confirmed" in the indicators.

## Times are in order

- A planned or actual end time must be after its start time, on the same day or on a later day.
- The time of a fault cannot be after the time of its reception.
- Events recorded before this change are not changed.
- The times of one work order follow the process: planned start, then arrival, then the temporary restoration, then the definitive repair. A later time cannot be before an earlier one.
