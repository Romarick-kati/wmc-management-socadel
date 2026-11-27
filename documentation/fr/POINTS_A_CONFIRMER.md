# Points à confirmer avec les superviseurs

Aucune règle ci-dessous n'a été inventée : chaque point est soit **non défini** dans les documents, soit **en contradiction** entre documents, soit une **décision d'implémentation minimale** à valider.

## A. Contradictions entre documents
| # | Point | Constat | Choix actuel |
|---|---|---|---|
| 1 | Numérotation cotation | Workflow consolidé : 4a/4b/4c. Document « Qualification et cotation » : 3a/3b/3c (et qualification = étape 2). | 4a/4b/4c (workflow consolidé) |
| 2 | Libellé P2 | Workflow : « Important ». Document de cotation : « Urgent ». | « Important » |
| 3 | Création de l'OT | Doc 1 : l'exploitation affecte l'OT à une équipe. Doc 2 (RACI) : idem (Exploitation = R), WMC crée l'OT. Étape 9 du workflow : « désignation de l'équipe terrain ». | L'OT est créé sans équipe ; l'équipe est désignée à l'étape 9 |
| 4 | SGBD | CDC §11.5 : bases Oracle / SQL Server. Stack du projet : MySQL. | MySQL |
| 5 | Statuts incident | CDC §3.4 : Nouveau, Affecté, En cours, Résolu, Clôturé, On hold. | Ces 6 statuts (voir D) |

## B. Informations non fournies (rien n'est calculé)
- Matrice et seuils de la **priorité finale** : l'opérateur choisit P0–P3 (étape 4c), sans formule.
- Forme du « niveau de criticité sécurité / impact » (question déjà posée dans les commentaires) : saisie en texte libre.
- Formules et sources **MTTR, MTBF, SLA**, analyse des OT (étape 25) : non calculés, affichés « à confirmer ».
- Déclencheurs du **REX** (étape 26) : formulaire disponible après clôture, sans condition.
- Conditions obligatoires de **clôture** (étape 24), checklist de **validation WMC** (étape 20) et procédure de rejet.
- Champs obligatoires à la réception : aucun (conforme à « l'absence d'information n'empêche pas l'enregistrement »).
- Représentation de la **localisation** : texte et/ou latitude-longitude (les deux sont possibles ; choix du superviseur à confirmer).
- **Matrice des droits par rôle** (CDC §13 « à affiner ») : les 6 rôles existent, mais tout utilisateur connecté accède à tous les modules.
- Liste des **exploitations** et des **équipes** : saisies par l'utilisateur (aucune donnée inventée).

## C. Décisions d'implémentation à valider
1. Ordre imposé uniquement selon le workflow (ex. pas d'OT avant l'orientation ; cotation impact après sécurité ; validation WMC avant « réseau modifié ? » et avant clôture).
2. Clôture de l'incident : exige que **chaque OT lié** ait un compte rendu **validé** (étape 20) ; la validation (20) et la clôture (24) restent deux actions distinctes.
3. Tâche GTR « Mise à jour du Référentiel Réseau » : créée automatiquement uniquement si « réseau modifié = Oui » après validation (CDC §8.4).
4. Statut incident : *Affecté* après l'orientation, *En cours* au départ confirmé de l'équipe, *Résolu* après validation WMC, *Clôturé* à l'étape 24. *On hold* n'est pas déclenché automatiquement.
5. Disponibilité équipe : *Affectée* (étape 9) → *En intervention* (départ) → *Disponible* (compte rendu).
6. Une étape peut être ré-enregistrée (le journal conserve toutes les versions ; la dernière fait foi).
7. Heure de réception : proposée à l'heure actuelle, modifiable par l'opérateur.

## D. Hors périmètre de cette livraison
Étape 1 (détection, hors plateforme) · pièces jointes/photos (références texte seulement) · export PDF/Excel · application mobile Android et mode hors ligne (CDC §7) · travaux programmés/consignation (CDC §4) · gestion des actifs · intégrations GIS/SCADA/OMS/SAP · carte interactive · notifications · administration des utilisateurs.

## E. Ajouts de cette itération (à valider)
- Niveaux de criticité sécurité et impact (listes vides = texte libre).
- Matrice priorité : format « sécurité|impact=P », vide par défaut.
- Liste de contrôle de validation WMC (identifiant, libellé FR/EN, obligatoire).
- Conditions de clôture : validation superviseur, satisfaction client, archivage (désactivées).
- Obligation du lieu textuel / coordonnées : désactivées ; contrôlées à l'étape 3 seulement.
- Formats et tailles des pièces jointes : provisoires (10 Mo ; photos jpg/jpeg/png/webp ; documents pdf, doc, docx, xls, xlsx, csv, txt, images).
- Destinataires des notifications par événement : provisoires.
- Matrice des droits par rôle : provisoire (tous les rôles accèdent à tous les modules sauf paramètres).
- Modules proposés (carte, planification, exports, notifications) : non établis par les documents.
- Rapport fonctionnel Phase 1 (`Rapport_Fonctionnel_WMC_Phase_1.docx`) : fichier corrompu, à renvoyer.

## F. Suppression et données (décision à valider)
- Archivage réversible des incidents et OT (administrateur, motif obligatoire) ; aucune purge définitive des incidents.
- Suppression définitive limitée aux pièces jointes et aux références inutilisées.
- Qui peut archiver, restaurer, consulter la base de données : administrateur seul (provisoire).
- Durée de conservation de la corbeille et des journaux : non définie.

## G. Écarts avec le cahier des charges (voir COUVERTURE_CDC.md)
- Base de données : CDC § 11.5 demande Oracle ou SQL Server ; projet en MySQL.
- Application mobile terrain (§ 2.7, VII) : non réalisée.
- Travaux programmés et coupures (§ 4) : non réalisés comme module.
- Actifs réseau (§ 2.4) : non réalisés.
- Gestion des comptes utilisateurs (§ 13) : écrans de création et de gestion absents.
- Intégrations GIS, SCADA, OMS, AMI, IEC 61968 (§ 10, § 12) : non réalisées.
- Catégories d'incident et types d'OT : listes officielles non fournies.

## H. Décisions de cette itération (validées par le chef de projet)
- Gestion des comptes, attribution des rôles, gestion des droits : **hors périmètre**. Aucun écran ne les fournit ; les comptes sont créés par le seeder.
- Matrice des droits et interrupteurs de modules : **supprimés de l'interface** ; les droits sont fixes (voir ROLES_WMC.md).
- Opérateur WMC : limité aux activités qui lui sont attribuées par les documents.
- Programmation des travaux, actifs, application mobile Android : **hors périmètre de la livraison actuelle**.
- Base de données : MySQL retenu (aucun SGBD imposé par les documents disponibles).
- À confirmer : profils Exploitation Technique et CCR (étapes 7 à 11) ; décideur de l'étape 21 ; droits de l'Administrateur ; corbeille et consultation de la base (non documentées).
