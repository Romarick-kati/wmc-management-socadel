# Couverture du cahier des charges (CDC Plateforme WMC Phase 1, v2.4)

Légende : **Réalisé** = fonctionne et est testé · **Partiel** = une partie seulement · **Non réalisé** = absent de cette version.
Aucun statut « Réalisé » n'est donné sans test ou sans écran vérifié.

## Workflow des 26 étapes (document « Description Étape 1 » et schéma consolidé)

| Étape | Statut | Preuve |
|---|---|---|
| 1 Détection | Hors plateforme (décrit par le document) | — |
| 2 Réception et enregistrement (canal, source, pièces jointes, horodatage, n° unique, statut Nouveau) | **Réalisé** | `api_reception_test.py` 11/11 ; `api_smoke_test.py` |
| 3 Qualification | **Réalisé** | `api_smoke_test.py` |
| 4a Cotation sécurité / 4b impact / 4c priorité finale (P0 à P3, libellés du document) | **Réalisé** ; matrice et niveaux à confirmer | `api_extension_test.py` |
| 5 Orientation vers l'exploitation | **Réalisé** | `api_smoke_test.py` |
| 6 Création d'OT (1 incident → N OT) | **Réalisé** | `api_smoke_test.py` |
| 7 à 10 Préparation, planification, désignation d'équipe, suivi | **Réalisé** | `api_smoke_test.py` |
| 11 Manœuvres CCR et consignation | **Partiel** : cases à cocher, pas de gestion détaillée des consignations | `api_smoke_test.py` |
| 12 à 19 Terrain : départ, arrivée, diagnostic, blocage et reprise, réalisation, T1, T2, compte rendu | **Réalisé** | `api_smoke_test.py`, `e2e_ui_flow.py` |
| 20 Validation WMC | **Réalisé** ; checklist à confirmer | `api_extension_test.py` |
| 21 Réseau modifié ? | **Réalisé** | `api_smoke_test.py` |
| 22 Tâche GTR automatique | **Réalisé** | `api_smoke_test.py` |
| 23 Mise à jour du référentiel (SIG, SCADA, DAO, données techniques, plans, base de connaissances) | **Partiel** : cases à cocher, pas de liaison avec SIG / SCADA / DAO | `api_smoke_test.py` |
| 24 Clôture (superviseur, satisfaction client, archivage) | **Réalisé** ; conditions à confirmer | `api_extension_test.py` |
| 25 KPI (MTTR, MTBF, SLA) | **Non calculé** : formules absentes des documents ; comptages seulement | Tableau de bord, Rapports |
| 26 REX | **Réalisé** ; déclencheurs à confirmer | `api_smoke_test.py` |

## Chapitres du CDC

| § | Exigence | Statut | Remarque |
|---|---|---|---|
| 2.1 / III Incidents | Création, priorité, affectation, suivi, clôture, historique ; numéro unique, qualification, localisation, catégorie, priorité, statut, équipe affectée | **Réalisé** | Catégorie = texte libre (liste officielle non fournie). Équipe affichée sur la fiche incident. |
| 2.2 / V Ordres de travail | Création, planification, affectation, suivi, clôture | **Partiel** | Pas de type d'OT officiel ; planification = dates saisies |
| 2.3 / VI Équipes terrain | Gestion, disponibilité, affectation, historique | **Partiel** | Pas de localisation des équipes (exigée par le § 2.3) ; historique par les événements |
| 2.4 Actifs réseau | Rattachement des interventions aux actifs ; traçabilité | **Non réalisé** | Seul un champ texte « ouvrage » existe |
| 2.5 Référentiel réseau | Identification, déclaration, validation, suivi des modifications | **Partiel** | Tâches GTR et suivi ; validation GTR à confirmer |
| IV Travaux programmés (§ 4.1 à 4.13) | Types, création, planification, préparation, ressources, suivi, reports, liens OT et coupures, clôture | **Non réalisé** comme module | Seule la planification des OT existe. Coupures programmées absentes. |
| 5.5 Modifications réseau | Déclaration, création automatique de tâche | **Réalisé** | Voir étapes 21 et 22 |
| VII Application mobile terrain | Application mobile, hors ligne, informations collectées, sécurité | **Non réalisé** | L'interface web est adaptée aux petits écrans, sans mode hors ligne |
| 9 Tableaux de bord et export | Tableaux de bord incidents, OT, équipes, référentiel ; export | **Partiel** | Tableau de bord et exports CSV réalisés ; export PDF et Excel natif non générés côté serveur |
| 10 Interopérabilité IEC 61968 | Normes d'échange | **Non réalisé** | Aucune interface |
| 11.5 Base de données | Oracle ou SQL Server (CDC) | **Écart** | Projet réalisé en MySQL (décision de l'équipe) ; à confirmer |
| 11.4 Application mobile | Application mobile (CDC) | **Non réalisé** | Voir VII |
| 12 Intégrations (GIS, SCADA, OMS, AMI, gestion d'actifs) | Préparation future | **Non réalisé** | Prévu, pas construit |
| 13.2 à 13.4 Gestion des utilisateurs, profils, accès | Création et gestion des comptes, profils, accès | **Partiel** | 6 profils et connexion réalisés ; **écrans de création et gestion des comptes absents** (à ajouter) |
| 13.5 Historisation | Traçabilité des actions | **Réalisé** | Journal par étape, archivage et restauration tracés |
| 15 Tests de validation | Tests fonctionnels et cas minimaux | **Partiel** | 140 contrôles automatiques et un parcours navigateur ; pas de jeu de tests formel par cas du CDC |

## Ce qu'il faut décider ou construire ensuite (par ordre d'impact)

1. **Gestion des comptes utilisateurs** (§ 13) : création, désactivation, changement de mot de passe. Indispensable pour un usage réel.
2. **Actifs réseau** (§ 2.4) : registre des ouvrages et rattachement aux incidents et aux OT.
3. **Travaux programmés et coupures** (§ 4) : module complet, à construire ou à exclure par décision.
4. **Application mobile terrain** (§ 2.7 / VII) : décision de réaliser une application ou une version web adaptée avec mode hors ligne.
5. **Intégrations** (§ 10 et 12) : hors périmètre tant que les systèmes cibles ne sont pas fournis.
6. **Base de données** (§ 11.5) : confirmer MySQL ou Oracle / SQL Server.
