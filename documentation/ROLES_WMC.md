# Rôles et droits du WMC (règles fixes, issues des documents)

Les droits ne sont **pas modifiables** dans l'application : la gestion des comptes et des droits est hors périmètre approuvé.
Les sources sont indiquées ; les lignes marquées **PROVISOIRE** ne sont pas attribuées à un profil par les documents.

## Profils (CDC § 13.3)
Administrateur · Superviseur WMC · Opérateur WMC · Responsable Référentiel Réseau · Chef d'Équipe · Technicien Terrain.
CDC § 13.4 : « Chaque utilisateur ne devra accéder qu'aux fonctionnalités correspondant à son rôle. »

## Qui fait quoi, étape par étape

| Étape | Activité | Profil | Source |
|---|---|---|---|
| 2 | Réception et enregistrement | Opérateur WMC | Document « Étape 1 » : « L'opérateur WMC réalise l'activité de réception » |
| 3 | Qualification | Opérateur WMC | Tableau RACI « Qualification et cotation » (R) |
| 4a, 4b, 4c | Cotation sécurité, impact, priorité finale | Opérateur WMC | Tableau RACI « Qualification et cotation » (R) |
| 5 | Orientation vers l'exploitation compétente | Opérateur WMC | Tableau RACI « Processus de gestion des incidents » (R) |
| 6 | Création de l'OT, rattachement à l'incident | Opérateur WMC | Tableau RACI « Processus » : « Créer l'OT » (R) ; « S'assurer du rattachement » (R) |
| 7 à 10 | Préparation, planification, désignation d'équipe, suivi | **PROVISOIRE : Superviseur WMC** | Exploitation Technique : aucun profil dans le CDC § 13.3 |
| 11 | Manœuvres et consignation (CCR) | **PROVISOIRE : Superviseur WMC** | CCR : aucun profil dans le CDC § 13.3 |
| 12 à 19 | Départ, arrivée, diagnostic, blocage et reprise, réalisation, T1, T2, compte rendu | Chef d'Équipe, Technicien Terrain | Voie « Équipe terrain » du schéma consolidé |
| 20 | Validation WMC du compte rendu | Opérateur WMC, Superviseur WMC | Voie « WMC » du schéma consolidé |
| 21 | Le réseau a-t-il été modifié ? | Opérateur WMC, Superviseur WMC | **PROVISOIRE** : décideur non précisé dans les documents |
| 22, 23 | Tâche GTR, mise à jour du référentiel | Responsable Référentiel Réseau | Voie « GTR » du schéma consolidé |
| 24 | Clôture | Superviseur WMC | Document : « WMC Supervisor and Performance Function » — contrôle de clôture |
| 25 | KPI et archivage | Superviseur WMC | Document : « Performance monitoring » — non calculé (formules absentes) |
| 26 | REX | Superviseur WMC | Document : « archiving and experience feedback » |

## Autres actions

| Action | Profils autorisés | Source |
|---|---|---|
| Joindre des pièces à la réception | Opérateur WMC | Réception |
| Joindre des photos d'intervention | Chef d'Équipe, Technicien Terrain | Étape 19 |
| Consulter les incidents, OT, équipes | Tous les profils | Lecture seule ; CDC § 13.4 |
| Administrer les règles non confirmées (Paramètres) | Administrateur | Règles configurables, à confirmer par Eneo |
| Corbeille (archivage et restauration), consultation de la base | Administrateur | **Hors CDC** : ajouté à la demande du projet, à confirmer |
| Exports CSV, rapports | Superviseur WMC | Reporting : rôle du superviseur |

L'Administrateur n'exécute aucune étape opérationnelle.

## Points à confirmer par Eneo
- Un profil « Exploitation Technique » et un profil « CCR » n'existent pas dans le CDC : les étapes 7 à 11 sont provisoirement confiées au Superviseur.
- Décideur de l'étape 21 (réseau modifié) : non précisé.
- Droits de l'Administrateur : le CDC § 13.2 parle de gestion des utilisateurs, hors périmètre retenu ; son rôle opérationnel est donc nul.
