# Audit du projet WMC — deuxième itération

Périmètre : code existant (backend CodeIgniter 4 + MySQL, frontend React/TypeScript), documents fournis, exigences du message de cadrage.

## 1. Constats sur les documents sources

| # | Document | Constat | Traitement |
|---|---|---|---|
| D1 | `Rapport_Fonctionnel_WMC_Phase_1.docx` | **Fichier corrompu** : ce n'est pas un DOCX (aucun en-tête ZIP ; 484 octets non nuls sur 246 689). Le rapport fonctionnel de la Phase 1 **n'a donc pas pu être lu**. | Non utilisé. **À renvoyer** pour vérification des exigences Phase 1. |
| D2 | Consolidé (chart 26 étapes) vs « Qualification et cotation » | Numérotation : le consolidé utilise 3 / 4a / 4b / 4c ; le document de cotation utilise 3 (qualification) puis 3a / 3b / 3c. | **Conservé tel quel dans la documentation, non réécrit.** L'application utilise 3 / 4a / 4b / 4c (consolidé) et l'indique dans `POINTS_A_CONFIRMER.md`. |
| D3 | Libellé P2 | Consolidé : « Important ». Document de cotation : « Urgent ». | **Libellé retenu : P2 = Important**, conformément à la demande. Conflit signalé pour confirmation. |
| D4 | Création / affectation des OT | Deux documents décrivent différemment les rôles Exploitation et WMC (voir `POINTS_A_CONFIRMER.md` A3). | Aucun RACI inventé. WMC crée et relie l'OT ; Exploitation fournit les exigences techniques et ressources ; l'équipe est désignée à l'étape 9 avec contrôle des compétences par Exploitation. **À confirmer.** |
| D5 | CDC §11.5 | Mentionne Oracle / SQL Server ; la plateforme utilise MySQL (choix du projet). | MySQL conservé, conflit signalé. |
| D6 | Étape 24 (clôture) | Liste « validation superviseur », « satisfaction client », « archivage » sans dire lesquels sont obligatoires. | Chaque condition est un **réglage** (désactivé par défaut, marqué « à confirmer »). |
| D7 | Étape 4c | Matrice prédéfinie citée, non fournie. | Matrice configurable, vide par défaut. Le suggestion de priorité est **informative** ; l'opérateur choisit. |

## 2. Ce qui fonctionnait avant cette itération (vérifié)

- Enregistrement d'un incident sans aucune information (étape 2), numéro unique, horodatage, statut « Nouveau ».
- Persistance MySQL, migrations sur base vide, création de 6 comptes (un par rôle CDC §13.3).
- Journal de traçabilité de chaque étape.
- Suite de tests `api_smoke_test.py` : **49/49**.

## 3. Corrections apportées

| Sujet | Avant | Après |
|---|---|---|
| Cotation sécurité / impact | Texte libre uniquement | Niveaux configurables (`assessment.*_levels`), texte libre si non configurés |
| Priorité | Choix libre | Choix de l'opérateur ; suggestion de la matrice si configurée ; **séparée du statut d'intervention** (`incidents.priority` vs `work_orders.intervention_status`) |
| Localisation | Une seule valeur, écrasée à la qualification | `reported_location` conservé pour toujours ; `location` et coordonnées corrigeables ; contrôles facultatifs configurables |
| Règles non confirmées | Codées en dur | Dans `wmc_settings`, avec statut *confirmé / provisoire / à confirmer* et source documentaire |
| Droits | Aucun contrôle par rôle | Matrice rôle × module modifiable par l'administrateur ; l'administrateur ne peut pas être verrouillé |
| Pièces jointes | Références texte | Upload réel : photos d'incident, documents, photos d'intervention (étape 19) ; contrôle d'extension **et** de contenu réel (finfo), taille, SHA-256, stockage hors dossier public, téléchargement authentifié |
| Notifications | Absentes | Notifications internes par rôle (proposé), lues / non lues |
| Cartes / planification / exports | Absents | Carte (marqueurs par priorité et statut), planification avec détection de conflits d'équipe, export CSV (Excel), rapports imprimables (PDF via le navigateur) — **tous proposés et désactivables** |
| Validation WMC (étape 20) | Décision seule | Liste de contrôle configurable, cochée dans l'interface |

## 4. Anomalies trouvées et corrigées pendant l'audit

1. **Identifiants en chaîne** dans les réponses carte / planification : comparaison et contrôles de type incorrects → entiers renvoyés par l'API.
2. **Carte : injection HTML possible** via le libellé de lieu (popup Leaflet) → toutes les valeurs sont échappées.
3. **Route de réglages** refusait les clés contenant un point (`location.require_coordinates`) sous certains serveurs → route acceptant tout nom de clé.
4. **Étape 16/19** : le statut d'intervention pouvait rester « En cours » après compte rendu → remis à vide à la clôture de l'intervention.
5. **Affichage** : les champs obligatoires de cotation (niveau) n'avaient pas d'écran → ajoutés ; la liste de contrôle de validation n'avait pas d'écran → ajoutée.
6. **Messages d'erreur 409** trompeurs (« étape précédente requise ») → messages distincts (conflit, droits).
7. **Journal d'export** : une tentative d'écriture avec incident 0 a été retirée avant livraison.

## 5. Ce qui reste volontairement non résolu

Voir `POINTS_A_CONFIRMER.md` pour la liste complète. En résumé : matrice de priorité et seuils ; formes des niveaux de criticité ; conditions de clôture ; checklist de validation WMC ; transitions de statut d'intervention ; droits détaillés par rôle ; obligation du lieu textuel et des coordonnées ; destinataires des notifications ; déclencheurs du REX ; formules MTTR / MTBF / SLA.

## 6. Limites techniques (à connaître)

- **Excel natif (.xlsx) et PDF serveur** : aucune bibliothèque de génération n'est disponible dans ce projet sans accès réseau. L'export est en **CSV** (séparateur `;`, UTF-8 avec BOM — s'ouvre directement dans Excel). Les rapports PDF sont des pages imprimables : « Imprimer → Enregistrer au format PDF ».
- **Carte** : les fonds de carte OpenStreetMap nécessitent un accès Internet ; sans accès, les marqueurs restent visibles sur fond gris.
- **Notifications** : uniquement dans l'application (pas d'e-mail, SMS ou mobile).
- **Application Android** : non réalisée. L'API est en place (JSON, jetons) mais aucune application mobile n'a été écrite.
- **Phase 1** : le module Réception (enregistrement, liste, fiche) reste verrouillé et actif. Les étapes 3 à 26 sont dans des modules séparés, désactivables, et leur ordre se règle dans les paramètres.
- Tests exécutés sur MariaDB 10.11 (environnement de développement), **non exécutés sur votre MySQL 8.4 (port 3307) ni sous Windows**.

## 7. Tests

| Suite | Commande | Résultat |
|---|---|---|
| Workflow 26 étapes (API) | `python documentation/api_smoke_test.py` | 49 / 49 |
| Règles, pièces jointes, notifications, carte, planification, droits, modules | `python documentation/api_extension_test.py` | 42 / 42 |
| Interface (navigateur) | contrôle des libellés non traduits et des erreurs JavaScript sur tous les écrans nouveaux | aucune clé brute, aucune erreur (hors tuiles de carte, sans accès Internet) |
| Migrations | `php spark migrate` sur base vide | OK |


---

# Troisième itération — suppression, corbeille, base de données, parcours complet

## Ce qui a été ajouté
- **Archivage** (suppression réversible) des incidents et des OT, avec motif obligatoire, réservé à l'administrateur. Les OT d'un incident sont archivés avec lui. Restauration possible depuis la corbeille ; un OT ne peut pas être restauré si son incident est encore archivé.
- **Suppression définitive** uniquement pour les pièces jointes (fichier + ligne) et les exploitations / équipes **jamais utilisées** (refusé sinon, 409).
- **Journal conservé** : chaque archivage et restauration est écrit dans `workflow_events` avec son motif.
- **Base de données** (administrateur) : 11 tables en lecture seule, recherche, tri, pagination. Colonnes sensibles (`password_hash`, `api_token_hash`, `token_expires_at`) jamais exposées. Seules les tables de la liste blanche sont accessibles.
- **Écrans** : Corbeille, Base de données, bouton *Archiver* sur fiches incident et OT, bouton de suppression sur pièces jointes, exploitations et équipes.

## Corrections faites pendant cette itération
1. Les listes actives (incidents, OT, carte, planification, exports, indicateurs, GTR, journal de pièces jointes) excluent désormais les éléments archivés.
2. La corbeille renvoyait des identifiants en chaîne : corrigé.
3. La réouverture de l'historique affichait le motif d'archivage automatique en anglais : remplacé par un libellé bilingue.
4. « Marquer tout comme lu » ne traitait que 200 notifications : traite désormais toutes les notifications visibles.
5. La route de la base de données refusait les noms de tables contenant un tiret bas (`workflow_events`) : corrigé.
6. Les tests API partagent une base : chaque suite réinitialise désormais les règles de niveaux, de liste de contrôle et de transition avant de tourner.

## Tests
| Suite | Résultat |
|---|---|
| `api_smoke_test.py` — workflow 26 étapes | 49 / 49 |
| `api_extension_test.py` — règles, pièces jointes, notifications, carte, planification, droits | 42 / 42 |
| `api_admin_test.py` — archivage, corbeille, restauration, base de données | 38 / 38 |
| `e2e_ui_flow.py` — **parcours complet par les écrans** : enregistrement, qualification, cotation sécurité / impact, priorité P1, orientation, création OT, étapes 7 à 21 (dont blocage et reprise), clôture 24, REX 26 ; puis archivage, corbeille, base de données, restauration | **tous les écrans du parcours passés**, 26 étapes enregistrées, tâche GTR créée automatiquement |
| Contrôle des libellés et erreurs JavaScript sur les écrans (tableau de bord, carte, planification, pièces jointes, rapports, impression, paramètres, corbeille, base de données) | aucune clé brute, aucune erreur |

## Points de conception à confirmer
- L'archivage est une **suppression réversible**. Une suppression définitive des incidents (avec leur journal) n'est pas proposée. Si Eneo exige une purge, elle devra être une décision explicite.
- La base de données est **en lecture seule** depuis le navigateur. La modification directe reste faite dans MySQL par un administrateur technique.
- Les droits par rôle des actions de suppression (tableau du README) sont une décision d'implémentation, à confirmer.

## Limites
- Le parcours navigateur a été exécuté sur MariaDB 10.11 et Chromium, pas sur MySQL 8.4 ni sous Windows.
- Les fonds de carte nécessitent Internet.
- Le test navigateur saisit des valeurs génériques dans chaque étape ; il prouve l'enchaînement et l'enregistrement, pas la pertinence métier des valeurs saisies.
