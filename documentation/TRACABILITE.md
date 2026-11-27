# Traçabilité : étape officielle → application

| Étape | Acteur (workflow) | Écran | Endpoint API | Stockage |
|---|---|---|---|---|
| 1 Détection | Sources | hors plateforme | — | — |
| 2 Réception | Opérateur WMC | Incidents → Nouvel incident | POST /api/incidents | incidents, workflow_events |
| 3 Qualification | Opérateur | Fiche incident → Qualification | POST /api/incidents/:id/steps/qualify | workflow_events + incidents |
| 4a Sécurité | Opérateur | idem | …/steps/safety | workflow_events |
| 4b Impact | Opérateur | idem | …/steps/impact | workflow_events |
| 4c Priorité | Opérateur | idem | …/steps/priority | incidents.priority |
| 5 Orientation | Opérateur | Fiche incident → Orientation | …/steps/orient | incidents.target_unit_id |
| 6 Création OT | WMC | Fiche incident → Ordres de travail | POST /api/work-orders | work_orders |
| 7 Préparation | Exploitation | Fiche OT | POST /api/work-orders/:id/steps/preparation | workflow_events |
| 8 Planification | Exploitation | Fiche OT | …/planning | workflow_events |
| 9 Équipe | Exploitation | Fiche OT | …/team_designation | work_orders.team_id |
| 10 Suivi | Exploitation | Fiche OT | …/monitoring | workflow_events |
| 11 CCR | CCR | Fiche OT | …/ccr | workflow_events |
| 12 Départ | Équipe terrain | Fiche OT | …/departure | work_orders.status |
| 13 Arrivée | Équipe terrain (sécurise la zone) | Fiche OT | …/arrival | workflow_events |
| 14 Diagnostic | Équipe terrain | Fiche OT | …/diagnosis | workflow_events |
| 15 Blocage | Équipe terrain | Fiche OT | …/blockage, …/blockage_resolved | work_orders.intervention_status |
| 16 Réalisation | Équipe terrain | Fiche OT | …/execution | workflow_events |
| 17 T1 | Équipe terrain | Fiche OT | …/t1 | workflow_events |
| 18 T2 | Équipe terrain | Fiche OT | …/t2 | workflow_events |
| 19 Compte rendu | Équipe terrain | Fiche OT | …/field_report | workflow_events |
| 20 Validation WMC | WMC | Fiche OT / Validation & clôture | …/wmc_validation | workflow_events |
| 21 Réseau modifié ? | WMC | Fiche OT | …/network_decision | work_orders.network_modified |
| 22 Tâche GTR | GTR | automatique | — | network_tasks |
| 23 MAJ référentiel | GTR | Référentiel réseau | PUT /api/network-tasks/:id | network_tasks |
| 24 Clôture | Superviseur | Fiche incident → Clôture & REX | POST /api/incidents/:id/steps/closure | incidents.status |
| 25 KPI | Superviseur | Rapports & KPI | GET /api/stats | comptages seulement |
| 26 REX | Superviseur | Fiche incident → Clôture & REX | …/steps/rex | workflow_events |
