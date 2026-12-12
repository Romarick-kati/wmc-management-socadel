# WMC: how the figures are calculated, the feedback step, travel, and users

This document says exactly how each figure in WMC is calculated, and where it comes from. Where the process document
(SOCADEL, "Processus de gestion des incidents WMC") does not give a rule, the rule used is written here as
**provisional**, and it can be changed later in one place (the file named in each section).

---

## 1. The indicators of step 26 (KPI calculation and archiving)

The indicators are calculated when step 26 is recorded, from the journal of events (`workflow_events`). The result is
stored in the event itself, so it can be read later in the history of the incident and it is not lost.
File: `backend/app/Controllers/WorkflowController.php`, function `kpiSnapshot()`.

| Indicator | Calculation | Source in the document | Status |
|---|---|---|---|
| **Mean time to repair (MTTR)**, in hours | For every closed incident: minutes between the reception time (`incidents.received_at`) and the time of the closure step (`closure` event). The mean of these durations, divided by 60. | Step 26: "MTTR global" | Calculated |
| **Time spent per step**, in hours | For every closed incident, the first time each step was recorded is kept. Between two consecutive steps (in the order of the process), the minutes between them are measured. For each step, the mean of these durations, divided by 60. Also gives the number of incidents measured. | Step 26: "MTTR par étape" | Calculated |
| **Backlog: incidents open** | Number of incidents not closed and not deleted. | Step 26: "backlog OT" | Calculated |
| **Backlog: work orders open** | Number of work orders not closed and not deleted. | Step 26: "backlog OT" | Calculated |
| **Age of the oldest open incident**, in days | Now minus the reception time of the oldest open incident, in days (one decimal). | Step 26: backlog | Calculated |
| **SLA respected**, in % | For every closed incident whose priority has a target in Settings (`sla.targets_hours`, in hours): the share of incidents whose MTTR is less than or equal to the target of their priority. | Step 26: "SLA respectés" | **Provisional**: no SLA values are in the document. Until the targets are entered, the SLA is shown as "to be confirmed" and is not calculated. |
| **Closed by priority** | Number of closed incidents for each priority (P0, P1, P2, P3). | Step 26: "autres KPI" | Calculated |
| **Closed by channel** | Number of closed incidents for each reception channel. | Step 26: "autres KPI" | Calculated |
| **Mean time between failures (MTBF)** | Not calculated. The document gives no formula and no data to compute it (it needs the operating time of each equipment). | Step 26 (not defined) | **Not calculated** |

**Example.** Two incidents closed: one received at 08:00 and closed at 12:00 (4 hours), one received at 09:00 and closed
at 15:00 (6 hours). MTTR = (4 + 6) / 2 = **5.0 hours**. If the P2 target is 5 hours and both are P2, the SLA is 50 %
(only the first is within 5 hours).

## 2. The experience feedback (REX), step 27

Step 27 is a form, not a calculation. The fields are typed by the operator or the supervisor:
the status of the feedback, the causes analysis, the corrective actions, the lessons learned and the good practices.
The document says the REX is "si nécessaire" (when required). Nothing is calculated for it. It is stored as a
step event, like every other step, with its author and its time.

## 3. The travel: distance, time and traffic

File: `backend/app/Libraries/Travel.php`. Settings: `travel.*` (listed below).

1. **Road route (preferred).** The position of the team's base and the position of the incident are sent to a routing
   server (OSRM). The server answers with the **road distance in km** and the **free-flow time**. The method shown on
   the screen is `road_network`.
2. **Estimate (fallback).** If the routing server does not answer, the distance is the **straight line** between the two
   points (haversine formula) x the road factor (1.35). The method shown is `estimate`.
3. **Traffic.** The free-flow time is divided by the traffic multiplier of the moment (Douala time). The default windows
   are 06:00 to 09:00 (x 0.55) and 16:00 to 20:00 (x 0.60). Outside these windows the multiplier is 1.0.
   Example: a route of 30 minutes free-flow, departing at 07:00, takes 30 / 0.55 = **55 minutes**.
4. **Time to leave and time to arrive.** The departure time given by the operator plus the duration gives the **arrival
   time** (the screen fills the arrival step with it).

Settings (all **provisional** until calibrated with real trips):

| Setting | Default | Meaning |
|---|---|---|
| `travel.routing_url` | `https://router.project-osrm.org` | Routing server. The public demo server is used by default; production should run its own OSRM. Empty = estimate only. |
| `travel.road_factor` | 1.35 | Road distance = straight line x this factor (used only in the estimate). |
| `travel.speed_kmh` | 25 | Average free-flow speed in the streets of Douala (used only in the estimate). |
| `travel.traffic_windows` | 06:00-09:00 x 0.55; 16:00-20:00 x 0.60 | Speed multiplier by time of day. |

**Important.** The routing server needs an internet connection from the machine that runs WMC. On a machine without
internet, WMC shows the **estimate** and says so. Live traffic (real-time jams) is not included: it needs a paid service.

## 4. How the users are created

There is no user administration screen yet. The accounts are created in the database by the seeder:

1. The list of accounts is in `backend/app/Database/Seeds/UserSeeder.php` (one account per role, name, email, role).
2. Run, in the `backend` folder: `php spark db:seed UserSeeder`. An email that already exists is skipped.
3. The password of a new account is the value of `wmc.seedPassword` if it is set, otherwise the demonstration password
   (`Socadel@2026`). Production refuses the demonstration password: a real password must be set first.
4. To see the accounts: phpMyAdmin (`http://localhost/phpmyadmin`), database `wmc_socadel`, table `users`.
   The password is stored as a hash (`password_hash`). Never type a password into that table by hand.
5. Planned: a screen for the administrator to create, activate, deactivate and reset accounts.

## 5. Where each rule is written (to change it later)

| Rule | File |
|---|---|
| Steps, their numbers, fields, required values, refusals | `backend/app/Libraries/Workflow.php` (mirror: `frontend/src/lib/steps.ts`) |
| Indicators of step 26 | `backend/app/Controllers/WorkflowController.php` (`kpiSnapshot`) |
| SLA targets | Settings: `sla.targets_hours` |
| Travel | `backend/app/Libraries/Travel.php`, Settings `travel.*` |
| Users | `backend/app/Database/Seeds/UserSeeder.php` |
| Lists the document defines | `frontend/src/lib/lists.ts`, `frontend/src/lib/steps.ts` |
