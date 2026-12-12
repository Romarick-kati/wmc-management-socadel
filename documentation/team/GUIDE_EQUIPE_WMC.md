# WMC: guide for the team

This guide explains the Work Management Center (WMC) for SOCADEL: what it does, the logic behind it, the database,
the screens, the code, the tests and how we work together. Read it once from start to end, then keep it open while you work.

Everything in this guide follows the process document of SOCADEL (version of 3 September 2026, "Processus de gestion
des incidents WMC"). When the code and the document disagree, the document wins, and the difference is recorded in
section 12.

---

## 1. What the system does

A fault on the electricity network becomes an **incident**. The incident is received, analysed, prioritised, handed to
a unit, carried out by one or more **work orders** (OT), checked, updated in the network references, closed, measured
and archived. WMC records every step, who did it, when, and why, so that the company can prove what happened.

Three ideas carry the whole system:

1. **Every step is an event.** Each time a step is saved, a new row is added to the journal. Nothing is overwritten.
   The current state of an incident is computed from the journal.
2. **The rules live in one place.** Each step is described once, in a definition file. The server checks the rules,
   the screens draw the forms from the same definition, and the tests check both.
3. **The server decides.** The screen only shows the state and asks. A step is refused by the server if the rules are
   not met, and the screen shows the reason.

---

## 2. Start the project on your computer

You need PHP 8.3, MariaDB or MySQL (XAMPP is fine), Composer, Node.js and Python 3 with `requests` and `playwright`.

1. **Database.** Start MariaDB. Create the database `wmc_socadel` (the script is `documentation/create_database.sql`).
2. **Backend.** In `backend/`: `composer install`, copy `.env.example` to `.env` and check the database settings,
   then `php spark migrate` and `php spark db:seed UserSeeder`.
3. **API.** In `backend/`: `php spark serve --port 8080`. Leave this window open.
4. **Frontend.** In `frontend/`: `npm ci`, then `npm run dev` (it opens on port 5173).
5. **Check.** Open `http://localhost:5173`, sign in as `operateur@socadel.local` with the demonstration password.
6. **Tests.** In `documentation/`: run `python api_smoke_test.py` and the other suites listed in section 9.

If a screen says "Cannot reach the server", the API window is closed or stopped. Start it again.

---

## 3. The logic of an incident, step by step

The steps follow the process document. The number of each step is the number used on the screens.

| Phase | Steps | What happens | Who |
|---|---|---|---|
| 1. Detect and register | 1, 2 | The report arrives by a channel (phone, SMS, WhatsApp, radio, email, agent, client). The incident gets its number. | Operator |
| 2. Analyse and prioritise | 3, 4a, 4b, 4c | Qualification, safety rating, impact rating, final priority. | Operator |
| 3. Prepare and coordinate | 5, 6, 8, 9, 10, 11 | Orientation to an exploitation unit (5), work order creation (6), preparation (8), planning (9), team designation (10), follow up (11). Step 7 is not built: the document marks it "to be confirmed". | Operator, team leader |
| 4. Execute | 12 to 20 | Network manoeuvres (12), team departure (13), arrival on site (14), diagnosis (15), blockage question (16), resumption after blockage (16a), execution (17), temporary restoration T1 (18), definitive repair T2 (19), field report (20). | Field team, CCR |
| 5. Validate, update and close | 21 to 27 | WMC validation (21), network modified? (22), reference sheet (23), reference update SIG, SCADA, Carto/DAO (24), closure of each work order and then of the incident (25), indicators and archive (26), experience feedback if required (27). | Supervisor, GTR, operator |

**Rules between steps**

- **Order.** A step cannot be saved before the steps it requires are saved. The screen shows "Previous step required".
- **Required fields.** A step with a required field is refused until the field is filled. The form stays open and says
  which field is missing.
- **Times are in order.** A planned or actual end is after its start, on the same day or on a later day. A fault time is
  not after its reception time. The times of one work order follow the process: planned start, then arrival, then the
  temporary restoration, then the definitive repair. A later time cannot be before an earlier one.
- **Blockage.** Answering "yes" puts the work order on hold and holds the execution until the resumption (16a) is
  saved. Answering "no" lets the work go on. The latest answer counts.
- **Refusals.** A validation refused or to be corrected, a permit refused, an authorisation refused, failed tests or a
  field report returned all need a comment. While the refusal is open, no other step can be saved, and the work order
  shows a banner with the reason, who wrote it and when. The refusal is corrected at the step that made it.
- **Validation (21).** A new validation needs a corrected field report saved after the previous validation. Only an
  approval lets the process go on to step 22.
- **Network (22).** "No" goes to the closure of the work orders (25). "Yes" creates the network task and requires the
  reference sheet (23) and the reference update (24).
- **Reference update (24).** SIG, SCADA and Carto/DAO must each be "updated" or "not applicable", and the quality check
  must be ticked. The reference sheet must be validated before the update.
- **Closure (25).** Each work order is closed on its own, after its validation and, for a network change, after the
  complete reference update. The incident is closed only when every one of its work orders is closed.
- **Indicators (26).** Calculated from the journal and stored with the step: mean time to repair, time spent per step,
  open backlog. The SLA is not calculated: the document gives no values, so it is marked "to be confirmed".
- **Closed incidents.** After the incident is closed, only steps 26 and 27 can still be recorded.

**Work order or incident?** Steps 3, 4a, 4b, 4c and 5 are per incident. Steps 8 to 24 are per work order, and so is the
closure of each work order in step 25. The closure of the incident (25), the indicators (26) and the feedback (27) are per
incident. A work order always belongs to exactly one incident, and its number is shown at the top of its form.

---

## 4. The database

The database is MariaDB, named `wmc_socadel`. The business tables are listed here. The full list of columns, with their
types, is in the appendix of the internship report, and it is generated from the real structure.

| Table | What it stores | Important columns |
|---|---|---|
| `incidents` | One report of a fault | incident_number (unique), received_at, channel, location, town, quarter, latitude, longitude, status, current_step, priority, target_unit_id, duplicate_of_id, deleted_at |
| `work_orders` | One intervention of an incident | wo_number (unique), incident_id, intervention_type, team_id, status, intervention_status, network_modified, deleted_at |
| `workflow_events` | The journal: one row per saved step | incident_id, work_order_id, step_key, step_no, data (JSON text), user_id, created_at |
| `attachments` | Photos and documents | incident_id, work_order_id, category, original_name, stored_name, size_bytes, sha256, uploaded_by |
| `field_teams` | Teams in the field | name, base, zone, leader_name, members, availability |
| `exploitation_units` | Units that receive incidents after orientation | name, zone, is_active |
| `network_tasks` | Network update tasks (GTR) | task_number (unique), incident_id, work_order_id, status, systems_updated, closed_at |
| `users` | Accounts | full_name, email (unique), password_hash, role, language, is_active, api_token_hash, token_expires_at |
| `access_requests` | Requests to perform a step a profile may not perform | user_id, step_key, incident_id, status, decided_by |
| `notifications` and `notification_reads` | Events for several people, and who has read them | event_type, incident_id, work_order_id; notification_id, user_id, read_at |
| `wmc_settings` | The rules that the administrator can change | setting_key, value, updated_by |
| `migrations` | The history of changes to the structure | version, batch |

**How the tables link.** One incident has many work orders, events, files and network tasks. One work order belongs to
one team and has many events and files. The links are columns that hold the id of the other row. **Important:** the
database has no foreign key constraints yet. The application checks every link before it writes. Adding the constraints
is a planned migration, after the existing links are checked.

**Why a journal.** A status column overwritten at each step would lose the history, and the rules need the order of
events (a validation is valid only after a corrected field report). So the journal keeps every step, and the status is
computed from it.

**Times.** Stored in universal time (UTC). Shown in the time of the device that looks at them.

**Changing the database.** Never change the structure by hand. Write a numbered migration in
`backend/app/Database/Migrations/` and run `php spark migrate`. Never edit a `password_hash` by hand.

---

## 5. The screens

| Page | Path | What it is for |
|---|---|---|
| Sign in | `/` | Entry with a personal account. |
| Overview | `/` | Open work, incidents to validate, recent activity. |
| Incidents | `/incidents` | The list, with search. Opening an incident shows its tabs: reception, processing, work orders, attachments, history. |
| Incident map | `/map` | Incidents on the map. |
| Analytics | `/analytics` | Charts and the mean time to repair. |
| Qualification | `/qualification` | Qualification, safety, impact and priority of incidents (steps 3 to 4c). |
| Technical orientation | `/coordination` | Incidents waiting for orientation (step 5). |
| Interventions | `/interventions` | Field execution of work orders (steps 12 to 20). |
| Work orders | `/work-orders` and `/work-orders/new` | The list, and the form to create a work order from an open incident. |
| Work order page | `/work-orders/:id` | Its steps in phases, with previous, next and "do now" buttons and the banner of open refusals. |
| Field teams | `/teams` | Teams, their base, zone, leader, availability. |
| Network reference | `/network` | Network tasks (GTR) and their status. |
| Validation and closure | `/validation` | Work waiting for validation and incidents waiting for closure. |
| Reports and KPI | `/reports` | Exports (CSV) and indicators. |
| Process | `/workflow` | The 27 steps as a reference, with their numbers. |
| Attachments | `/attachments` | Archives: one per folder (registration report, and each field work). |
| Archives and trash | `/trash`, `/archives/:id` | Archived incidents and work orders; restore; permanent deletion for those allowed. |
| Settings | `/settings` | The rules, with their status and their author. Administrator only. |
| Database | `/database` | A view for the administrator. |

**The step cards.** Each step is drawn by one generic component (`components/StepForm.tsx`). It reads the step definition
from `frontend/src/lib/steps.ts` and draws its fields, its lists and its button. A new field appears on the screen when
it is added to the definition. The number of the step is always shown on its card.

---

## 6. The code

**Backend** (`backend/app/`), CodeIgniter 4 on PHP 8.3.

- `Controllers/` (20 files): one per area. `WorkflowController` records every step. `IncidentController` handles intake.
  `WorkOrderController` handles work orders. `AttachmentController` handles files. `AdminController`,
  `SettingsController` and `AccessRequestController` handle administration.
- `Libraries/Workflow.php`: **the definition of every step**: its number, scope, required steps, fields and types. It also
  holds the rejection rules, the time order rules and the phases. Start here when a rule changes.
- `Libraries/Access.php`: which role may use which module.
- `Libraries/Settings.php`: the provisional values (radius of duplicates, travel speed, folder limits), with their range.
- `Libraries/Locator.php`, `Geocoder.php`, `Travel.php`, `Duplicates.php`: place lookup, travel estimate, duplicate check.
- `Libraries/ImageConverter.php`: TIFF and HEIC to JPEG, through ImageMagick.

**How a step is saved** (the same path for every step):

1. The screen sends the values to `POST /api/…/steps/<step>`. It sends no status, no time and no author.
2. The server reads the token and checks that it is valid.
3. The server checks the permission for this role.
4. The server checks each value against its type, and refuses an unknown or missing required value (HTTP 422, with the field).
5. The server checks the order rules, the open blockage, the open refusals, the time order and the comment rules (HTTP 409 with the reason).
6. The server writes one row in `workflow_events`.
7. The server applies the effects: incident status, work order status, team, network task.
8. The answer comes back, and the screen refreshes the card.

**Frontend** (`frontend/src/`), React 18, TypeScript, Vite, Tailwind CSS.

- `lib/api.ts`: the only place that calls the server. It adds the token, reads errors, and keeps a queue of changes when
  the connection is lost. A change in the queue is shown as "saved on this device", never as "saved on the server".
- `lib/steps.ts`: the step definitions for the screens (they mirror `Workflow.php`).
- `lib/lists.ts`: the drop-down lists, with the values of the document.
- `lib/serverMessages.ts`: the messages of the server are in English; this file translates them to the current language.
- `i18n/translations.ts`: every visible text, in French and English, with the same keys in both.
- `components/`: the reusable parts (step form, file preview, upload banner, camera, maps).
- `pages/`: the screens listed in section 5.

**Rule for translations.** Every new text is a key in `translations.ts`, in both languages. Run
`python check_text_keys.py` in `documentation/`: it must report no missing key before a delivery.

---

## 7. Users and access

**There is no screen to create a user yet.** The accounts are created by the seeder (`UserSeeder`), which creates six
demonstration accounts, one per role:

| Role (database value) | Account | Main use |
|---|---|---|
| `administrator` | admin@socadel.local | Accounts, settings, delegations, database view |
| `wmc_supervisor` | superviseur@socadel.local | Validation and closure |
| `wmc_operator` | operateur@socadel.local | Most steps, by default |
| `network_reference_manager` | referentiel@socadel.local | Network reference |
| `team_leader` | chef.equipe@socadel.local | Team work |
| `field_technician` | technicien@socadel.local | Field steps |

**To see the users:** open phpMyAdmin (`http://localhost/phpmyadmin`), choose `wmc_socadel`, then the table `users`.
You will see the name, the email, the role, the language and whether the account is active. The password is stored as a
hash, so it cannot be read, and it must never be typed into the table.

**To add a user today:** add the account to the list in `UserSeeder.php`, then run `php spark db:seed UserSeeder` in
`backend/`. The seeder skips an email that already exists. A user administration screen is planned.

**Calculations.** The indicators, the travel and the feedback step are explained in `documentation/team/CALCULS_ET_UTILISATEURS.md`.

**Delegation.** The administrator can let another role perform a step (Settings, responsibilities). A profile without the
right can send an access request, and the administrator approves or refuses it.

---

## 8. The rules of the project

- **Do not break a stored value.** Events are history. A value written in an old event keeps its meaning. Change the
  definition, not the data.
- **One source of truth.** A rule is written once, in `Workflow.php` (server) and mirrored in `steps.ts` (screen). If you
  change one, change the other, and run the tests.
- **Test before you send.** Run every suite in section 9 and the browser tests. Send nothing that has not passed.
- **Do not delete data to make a test pass.** Fix the cause.
- **Provisional values are marked.** A value the client has not confirmed is shown as provisional, with its source.
- **Commit with a message that says what changed and why.** One change per commit when possible.
- **Share the work through the repository.** Do not send files by chat only: they get out of date.

---

## 9. The tests

Run them from `documentation/` with the API running (and the web server for the browser tests).

| Suite | What it proves |
|---|---|
| `audit_steps.py` | Every step of the process is saved in order, with the blockage path (run it after any change to a step) |
| `check_text_keys.py` | Every text key exists in French and in English (run it, not a suite) |
| `api_time_order_test.py` | Times are in order (end after start, arrival after the planned start, restoration after arrival, required arrival fields) |
| `api_steps_21_26_test.py` | Steps 21 to 27: validation, network decision, sheet, reference update, closure, indicators, feedback |
| `api_rejections_test.py` | Refusals need a comment, block other steps, and are corrected at their own step |
| `api_validation_loop_test.py` | A refused validation is corrected and resubmitted before approval |
| `api_blockage_team_files_test.py` | Blockage works both ways, team creation is not repeated, a file is not stored twice in one folder |
| `api_policy_test.py` | Folder limits, the GTR save by the operator, blockage puts the work on hold |
| `api_extension_test.py`, `api_smoke_test.py` | Main path from reception to closure, roles, rules |
| `api_admin_test.py`, `api_reception_test.py`, `api_geocoding_test.py`, `api_time_duplicates_test.py`, `api_duplicates_auto_test.py`, `api_edit_place_test.py`, `api_archive_compare_test.py` | Administration, intake, place lookup, times, duplicates, archives |
| `api_travel_test.py`, `api_auto_travel_test.py` | Travel estimate and automatic arrival time |
| `api_conversion_test.py` | TIFF converted to JPEG (needs ImageMagick) |
| `e2e_ui_smoke.py`, `e2e_work_order_isolation.py` | The browser: sign in, register, create work orders, stay on the right incident |

A suite that fails is a signal to stop and understand the cause.

---

## 10. Delivering a version

1. Run all the suites. Check the browser pages in French and English for errors.
2. Commit with a clear message.
3. Build the bundle: `git bundle create WMC-Management.bundle --all`, and the zip without `node_modules`, `vendor`,
   `.env`, `dist` and the runtime files in `writable/`.
4. Send the bundle and the upgrade note (`UPGRADE.md`) to the supervisors, with the test commands.
5. The supervisors clone the bundle, follow `UPGRADE.md`, run `api_smoke_test.py`, and walk one work order through steps 21 to 27.

---

## 11. Problems you will meet, and what to do

| What you see | Cause | What to do |
|---|---|---|
| "Cannot reach the server" or many "connection refused" | The API is not running | Start `php spark serve --port 8080` in `backend/` |
| A step opens but does not save | A required field is empty, or a time is out of order | Read the message under the Save button; the missing field is marked |
| "Previous step required" on a card | An earlier step is not saved | Save the step named in the message |
| "The work was returned at step …" | A refusal is open | Correct the step named, then continue |
| "Every work order must be closed" | A work order of the incident is still open | Close each work order (step 25, work order) first |
| "Bearer undefined" in the network tab | A broken token stored in the browser | Sign out and sign in again; the app now refuses broken tokens |
| The database refuses access | The `root` password is different | Check `.env` against your MariaDB user |
| A TIFF or HEIC photo does not show | ImageMagick is not installed | Install ImageMagick (see `UPGRADE.md`), or download the file |

---

## 12. Open points and differences with the document

These are decisions that belong to SOCADEL. Do not decide them alone: note them and ask.

- **Step 7** (point of transition) is marked "to be confirmed" in the document. It is not built.
- **Validation outcomes.** The document has two outcomes: "validate" and "return for additional information". The
  application has four: approved, refused, to correct, pending review.
- **Who validates the reference sheet** (step 23) is not named in the document. The application uses a tick box.
- **SLA.** The document asks to measure the SLA but gives no values. The indicator is marked "to be confirmed".
- **Priority scales.** The priority presentation and the process document do not use the same levels.
- **Supervisor validation and customer satisfaction** at closure are optional settings, not confirmed by SOCADEL.
- **Foreign keys** are not in the database yet (see section 4).
- **Live traffic** for the travel estimate and the **live place lookup** need internet and, for traffic, a paid service.

---

## 13. Your first week

1. Read sections 1 and 3 with the document open beside you.
2. Run the project (section 2) and the tests (section 9).
3. Walk through one incident from registration to closure with a work order, using the operator account.
4. Read `Workflow.php` and `steps.ts` for one step of your choice (for example step 14), and explain it back to a colleague.
5. Tell the team which part you will own, and write it in the repository's issue list.
