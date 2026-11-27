# Field guide: what to enter, with examples

Generated from the translation file, so labels, help texts and examples match the screens. Examples are illustrations: replace them with the real names used at SOCADEL.

## Registration (step 2)

Entered by the operator from what is received. The system generates: the unique number, the registration date and time, the initial status **New**, the first journal entry, and the coordinates from the place names.

| Field | Example |
|---|---|
| Date et heure de réception |  |
| Canal de réception |  |
| Origine du signalement |  |
| Déclarant | Ex. : Mme Ngo Marie, habitante du quartier |
| Numéro de l’appelant (obligatoire si appel) | Ex. : 6 99 00 11 22 |
| Ville |  |
| Quartier | Ex. : Bonanjo, Akwa, Bonapriso, Bepanda, Bonabéri |
| Lieu précis (repère) | Ex. : Bonapriso, rue de la Cathédrale, près du marché |
| Autres lieux proches (facultatif, 3 au maximum) | Ex. : station Total de Bonanjo |
| Ouvrage / équipement concerné | Ex. : transformateur TR-12, poteau P-045, départ BT n° 2 |
| Description | Ex. : poteau penché sur la chaussée, fil à terre signalé par un passant |

Required: the **caller's number** when the channel is a phone call.

## Qualification and rating (steps 3 to 4c)

| Step | Field | Example | What it means |
|---|---|---|---|
| 3 qualification | Localisation confirmée | Ex. : carrefour Bonapriso–Cathédrale, face à la pharmacie | Localisation confirmée : le lieu vérifié, plus précis que le lieu signalé. |
| 3 qualification | Nature réelle de l’incident | Ex. : coupure BT, poteau tombé, fil à terre, transformateur hors service | Nature réelle de l’incident, déduite de la description et des symptômes rapportés. |
| 3 qualification | Ouvrage identifié | Ex. : poste PS-07, départ BT n° 2, poteau P-045 | Ouvrage identifié si possible : installation, équipement ou infrastructure concernée. |
| 3 qualification | Description consolidée | Ex. : après vérification sur place, un poteau béton est cassé à la base, les deux fils BT touchent le sol | Description consolidée : la description complète après vérification. |
| 3 qualification | Doublon de l’incident n° | Ex. : WMC-2026-000041 (laisser vide si ce n’est pas un doublon) | Si c’est un doublon : numéro de l’incident d’origine. |
| 3 qualification | Informations complétées |  | Informations complétées : date, heure, circonstances, ce qui manquait et ce qui a été ajouté. |
| 4a safety | Niveau de criticité |  | Niveau de criticité sécurité attribué par l’opérateur. Cette évaluation peut être révisée si de nouveaux éléments apparaissent. L’échelle officielle n’est pas encore fournie. |
| 4a safety | Nature du danger pour les personnes | Ex. : oui, des enfants jouent près du fil tombé | Décrire la nature du danger pour les personnes et les situations dangereuses identifiées, à partir de la description, de la localisation et des informations terrain. |
| 4a safety | Informations terrain |  | Ce qui a été constaté sur place ou rapporté, et qui sert à la cotation. |
| 4a safety | Acteurs consultés | Ex. : CCR (conduite du réseau), chef d’exploitation Douala | Acteurs consultés si besoin : Exploitation ou CCR. Laisser vide si personne n’a été consulté. |
| 4a safety | Commentaire | Ex. : prévoir une équipe avant 18 h | Commentaire libre de l’opérateur, facultatif. |
| 4b impact | Niveau de criticité |  | Niveau de criticité impact attribué par l’opérateur, avec le concours éventuel de l’Exploitation ou du CCR. Réévaluable. |
| 4b impact | Ampleur de l’événement | Ex. : quartier entier, 3 rues | Ampleur de l’événement : étendue du périmètre impacté (quartier, rues, nombre d’ouvrages). |
| 4b impact | Nombre de clients concernés | Ex. : 120 | Nombre estimé de clients concernés. |
| 4b impact | Impact sur les clients | Ex. : pas d’électricité dans 2 écoles et un marché | Impact sur les clients : ce qui n’est plus disponible pour eux. |
| 4b impact | Impact sur le réseau | Ex. : départ BT n° 2 hors service, poste PS-07 en charge réduite | Impact sur le réseau : ouvrages et départs affectés, état du réseau. |
| 4b impact | Sensibilité de la zone | Ex. : hôpital à 300 m, marché central | Sensibilité de la zone : sites à enjeu (écoles, hôpitaux, marchés, usines). |
| 4c priority | Priorité |  | Comparer le niveau de sécurité et le niveau d’impact, puis retenir la priorité applicable (P0 Sécurité, P1 Critique, P2 Important, P3 Normal). Le système ne calcule pas la priorité. |
| 4c priority | Justification | Ex. : danger pour les personnes et clientèle importante touchée | Pourquoi cette priorité. |

## Orientation, teams and work orders

| Field | Example |
|---|---|
| Exploitation unit | Ex. : Exploitation Douala Nord |
| Zone d’intervention | Ex. : Akwa, Bonanjo, Bonapriso, Bepanda |
| Nom (team) | Ex. : Équipe 1 Bonabéri |
| Base de rattachement | Ex. : dépôt de Bonabéri, ou agence de Bepanda |
| Chef d’équipe | Ex. : Jean Mbarga |
| Membres | Ex. : Paul Essomba (électricien), Marie Ngo (aide-électricienne) |
| Type d’intervention | Ex. : curative — remplacement de poteau |
| Actions à réaliser | Ex. : remplacer le poteau P-045, reposer le fil BT, contrôler la mise à la terre |
| Matériel | Ex. : 1 poteau béton 9 m, 50 m de câble BT, 4 serre-câbles |
| Moyens / ressources | Ex. : 1 camion nacelle, 2 électriciens, 1 aide |

## Rules the documents do not define yet

- The safety and impact criticality scales are not in the documents: the operator chooses a level; the list is set by the administrator in Settings.
- The priority is chosen by the operator from safety and impact; the system does not calculate it.
- P2 is shown as **Important** (consolidated workflow); the qualification document says **Urgent**: to be confirmed by Eneo.
