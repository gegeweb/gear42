# Dictionnaire technique · Modèle relationnel et migration 3 → 4

[Étape 1 de la 0.3.0](feuille-0.3.md). **Modèle validé, schéma 8 actif.** Le schéma 4 constitue le socle technique de l’étape 1. La [migration SQL](sql/migrate-v3-v4.sql) complète le [socle 3](sql/catalog-v3.sql) dans la transaction de l’adaptateur. La création neuve et la migration partagent le même script. Les extensions successives sont décrites aux sections 5 à 8.

## 1. Frontière du schéma 4

Une base par catalogue. Conserver les tables de la 0.2 sauf la colonne provisoire `article_measure.impedance_ohm`. Introduire les définitions, libellés, grandeurs, unités, groupes, règles, occurrences et cellules nécessaires à la lecture et à l’écriture d’une mesure simple. Le premier parcours doit fonctionner depuis une création neuve et après migration.

Deux identités déjà utilisées dans [Présentation](../desktop/presentation.ts) sont réservées dans chaque catalogue.

| Propriété | UUID stable | Source unique après migration |
|---|---|---|
| Impédance | `270947b8-8798-45d2-8d55-12507d8fe2fa` | Cellule décimale technique en Ω |
| Poids net | `9a524d1a-c419-4a60-b9c3-565b5957fec3` | `article_measure.net_kg`, édition dans Logistique |

Compatibilité — maintenir l’impédance facultative et accessible sur toutes les fiches existantes et nouvelles par une règle par défaut. Ne déduire aucune obligation, étoile, famille ni source de la X8. Permettre ensuite une exclusion explicite. Le poids reste consultable par référence même sans groupe Technique. Aucun changement de validation à la migration.

## 2. Relations cibles

Tables SQLite STRICT. Sauf indication contraire, chaque entité possède une clé primaire `id` UUID immuable. Les liens désignent des clés étrangères locales, avec suppression refusée si une référence subsiste. Les tables de liaison utilisent la paire indiquée comme clé primaire. Archiver les définitions utilisées. Conserver leurs versions pour relire les états anciens.

### Définitions et règles

| Relation | Clés et invariants validés |
|---|---|
| `technical_property` | Type parmi les [six types](dictionnaire.md), stockage technique ou liaison réservée au poids, date d’archivage. Type et stockage immuables après usage. |
| `property_version` | Clé (propriété, version entière positive). Grandeur et liste éventuelles, précision, forme numérique, multiplicité et traduction. Nouvelle version pour toute modification de sens. |
| `property_label` | Clé (propriété, langue). Libellé de référence non vide, traduction et état. Même principe pour groupes, grandeurs, unités, listes et options avec tables dédiées. |
| `quantity`, `unit` | Une grandeur possède plusieurs unités. Clé étrangère composite (grandeur, unité de référence) différée vers une unité de cette grandeur. Code unique par grandeur. Conversion versionnée, facteurs fournis protégés. |
| `property_unit` | Paire (version de propriété, unité). Imposer la même grandeur par clés composites. Une unité d’affichage doit être autorisée. |
| `property_group` | Groupe d’affichage ordonné, indépendant des composés. |
| `property_rule` | Propriété, portée par défaut, famille ou article. Contrôle exclusif des deux clés facultatives selon la portée. Trois index uniques partiels par propriété et cible, y compris le défaut sans cible. |
| `rule_setting` | Paire (règle, réglage). Valeur typée selon le réglage, avec clés étrangères pour groupe et unité. Absence de ligne = héritage, faux = désactivation explicite. Prévoir une action de remise à la valeur par défaut. |

Résoudre chaque réglage séparément, du défaut aux ancêtres puis à la famille principale et à la fiche. Conserver le mode d’affectation (ajout, surcharge, exclusion) et la provenance de chaque décision. Ne pas recopier les valeurs lors d’un reclassement. Calculer « Exceptions » par différence entre valeurs présentes et règles applicables. Appliquer les [contrôles de reclassement](heritage.md) avant confirmation.

### Occurrences et cellules

- `property_occurrence` rattache un UUID à un article et une propriété technique. Unicité (article, propriété, position). Position entière positive ou nulle, indépendante de l’identité. Une propriété simple monovaluée accepte uniquement la position 0. Le service vérifie cardinalité et doublons dans la transaction.
- `property_cell` relie une occurrence à une version de définition et éventuellement à un rôle. Deux index uniques partiels garantissent une cellule sans rôle par occurrence simple ou une cellule par paire (occurrence, rôle) pour un composé. Vérifier par clés composites l’appartenance du rôle au composé et l’identité de sa sous-propriété.
- Une cellule renseignée a exactement un contenu compatible avec son type. Prévoir `text_value` par cellule et langue, `boolean_value` avec 0 ou 1, `choice_value` avec option de la bonne liste et `numeric_value` pour entier ou décimal. Clé de contenu = cellule, sauf texte traduit. Interdire les types concurrents par discriminant et clé étrangère composite. Vérifier la présence du contenu avant validation de la transaction.
- Une absence ne crée aucune valeur. Une ligne composée partielle reste possible en brouillon. Effacer la dernière valeur simple retire l’occurrence courante et conserve sa trace dans le journal. Ne jamais réattribuer son UUID.
- Pour les nombres, conserver la saisie originale lorsqu’elle existe, l’unité, l’opérateur, les bornes et leur inclusion, les écarts et leur mode. Distinguer entier exact et décimal fini. Indexer les bornes normalisées par propriété pour la recherche. Les valeurs normalisées se reconstruisent à partir de la mesure et de la version de conversion. Aucun arrondi d’affichage en base.

### Extensions des lots suivants

Ces relations décrivent les dépendances à préserver. Les introduire par migrations versionnées au rythme des fonctionnalités.

| Lot | Relations et contraintes |
|---|---|
| 2–5 | `value_list` 1→N `list_option`, restrictions par règle, archivage sans perte. `compound_role` lie un composé à une définition simple, avec ordre et exigences. Deux rôles peuvent réutiliser la même définition. Un seul niveau. |
| 6 | `value_revision` identifie une cible stable et référence (article, révision) du journal. `revision_evidence` relie N révisions à N preuves datées. Origine, acquisition, confiance et vérification par révision. Verrou sur ligne ou cellule, levée motivée. |
| 7 | `formula_version` et `formula_input` identifient les dépendances et la sélection des lignes. Contrôle des cycles après héritage. Résultat automatique et surcharge distincts, avec liens vers les révisions d’entrée. |
| 8–9 | Ordre et activation KPI dans les règles. Calculer complétude et valeur retenue dans le service commun. Références rédactionnelles conservées dans le JSON, index inverse reconstructible. |
| 10 | Comparer les cibles par UUID et rôle. Une restauration référence sa source, respecte les verrous et crée une révision supplémentaire. |

Dès le premier lot, conserver `article_revision` comme journal unique de fiche. Lire les anciens événements d’impédance avec leur format d’origine. Pour les nouveaux, enregistrer dans l’enveloppe existante les identités, unités et états avant/après. Ne pas attribuer une ancienne révision à une occurrence créée à la migration. Comparer les anciennes mesures simples par article et propriété. Une modification effective de plusieurs champs crée une seule révision, une sauvegarde identique aucune.

## 3. Migration sur copie

1. **Orienter** — Distinguer création neuve et fichier existant. Refuser 0, version future ou structure inattendue. Pour 1 et 2, chaîner la [reprise vers 3](migration-0.2.md) sur copie sans bascule intermédiaire. À partir de 4, 5 ou 6, appliquer les seules migrations restantes sur la copie. Ouvrir directement une base 7 conforme.
2. **Isoler** — Terminer les brouillons, suspendre les accès, contrôler espace et verrouillage. Conserver hors Git une sauvegarde restaurable du dossier complet, médias et préférences compris. Inclure les transactions WAL validées. Créer une cible distincte sur le même volume. Si la source change, abandonner.
3. **Inventorier** — Contrôler structure, singleton, UUID, références, mesures finies non négatives, intégrité SQLite et clés étrangères. Relever par article les valeurs, statuts, numéros de révision, textes et historique. Conserver les références rédactionnelles sans les réécrire. Leur diagnostic fonctionnel relève du lot 9.
4. **Transférer** — Activer les clés étrangères avant `BEGIN IMMEDIATE`. Installer les définitions réservées, unités et règles. Pour chaque impédance non NULL, créer une occurrence et sa cellule en Ω, zéro compris. Copier le REAL sans conversion textuelle ni arrondi. L’ancienne saisie littérale est inconnue. Ne créer aucune provenance fabricant ou vérification fictive.
5. **Comparer** — Contrôler cardinalités et différences dans les deux sens sur (article, impédance). Seulement ensuite retirer la colonne. Comparer poids, dimensions, vue de transport, index, références, descriptions multilingues, préférences et journal à l’inventaire initial. Vérifier intégrité et clés étrangères. Appliquer le lot suivant sur la même cible. Fixer la version finale après contrôles puis valider.
6. **Basculer** — Fermer puis rouvrir la cible avec le nouvel adaptateur. Vérifier les lectures métier et l’absence de fichiers WAL en attente avant remplacement atomique. Conserver la sauvegarde et contrôler de nouveau après ouverture. En cas d’échec avant bascule, annuler et écarter la cible. En cas d’erreur interceptée après remplacement, rétablir la base originale conservée par lien physique puis contrôler son contenu avant de lever le marqueur. Ne jamais rétrograder une base modifiée en changeant son numéro.

## 4. Exploitation et recette

Fermer les autres instances et terminer les brouillons avant ouverture. Le [pilote de migration](../desktop/migration.ts) refuse les structures inattendues et compare les tables du schéma 3 par empreinte, en reconstituant la mesure d’origine via la vue `article_impedance`. Il vérifie la cible avant et après remplacement. Le dossier voisin caché `.migration-…` contient la sauvegarde complète dans `backup` et, en cas de succès, le bilan dans `report.json`. Le script SQL dépend de la fonction UUID de l’adaptateur et ne doit pas être exécuté manuellement.

**Interruption brutale** — Si `catalog.sqlite.pending` subsiste, l’ouverture est bloquée. Fermer Gear42 et conserver le dossier et le chemin de travail indiqué par le marqueur. Avant toute reprise, contrôler la version, l’intégrité et les clés étrangères de la sauvegarde. Restaurer le dossier complet depuis `backup` en préservant séparément le dossier interrompu. Ne pas supprimer simplement le marqueur. Pour revenir à Gear42 0.2.0, ouvrir une copie de la sauvegarde antérieure. Les changements effectués après la migration en sont absents.

**Périmètre du lot 1** — Le [stockage technique](../desktop/technical-store.ts) gère la cellule numérique simple d’impédance avec son unité et sa version de conversion. Une modification conserve les UUID, un effacement retire la cellule et l’occurrence, une nouvelle saisie ou une duplication attribue de nouveaux UUID. Le journal conserve les anciens instantanés et ajoute l’identité technique aux nouvelles révisions concernées. La saisie des autres types, les rôles composés, les plages et les conversions supplémentaires suivent les lots 3 à 5. Les valeurs de démonstration en mémoire ne sont pas importées.

**Recette locale** — Compilation et 59 tests réussis, ainsi que les parcours Electron général, articles et recherche sur profils temporaires. Les [essais sur disque](../tests/migration.cjs) couvrent les schémas 1 à 3, sauvegarde avec média fictif, zéro, absence et décimale, restauration historique, verrou, refus d’une structure inattendue et erreurs injectées avant et après remplacement. Une erreur interceptée simule un échec applicatif, sans reproduire une panne électrique.

Deux catalogues fictifs créés séparément avec le commit local `8e1c160` ont conservé leurs instantanés et journaux après migration et seconde ouverture, y compris les fiches validées et archivées. Aucun catalogue utilisateur utilisé.

## 5. Administration du dictionnaire

Le [passage de 4 à 5](sql/migrate-v4-v5.sql) ajoute les codes et groupes par défaut, listes, options, libellés, synonymes, exclusions et liaisons aux définitions versionnées. Il corrige deux contraintes du schéma 4 qui refusaient les paramètres numériques absents sur un type non numérique. Les réglages antérieurs sont repris à l’identique. Depuis 3, les deux migrations partagent une transaction et une sauvegarde. Depuis 4, la comparaison avant/après porte aussi sur les tables techniques.

- **Définitions** — Le type est fixé à la création. Les réglages de multiplicité, traduction textuelle, forme numérique ou liste créent une nouvelle version lorsqu’ils changent. La modification est refusée en présence d’usages incompatibles. Les deux propriétés réservées gardent leur type, leur groupe et leur source. Leurs libellés sont repris dans la fiche. Une modification du français conservant le même anglais signale la traduction à actualiser.
- **Portée** — L’écran présente les propriétés et articles potentiellement touchés avant confirmation. Pour une option, cet aperçu couvre toutes les propriétés liées à sa liste. Les changements de référentiel sont transactionnels et contrôlés par le jeton du catalogue. Aucune révision de fiche n’est créée par une simple modification de libellé technique.
- **Options** — Les restrictions excluent une option pour une propriété ou une branche de la famille principale. Les choix enregistrés restent lisibles. Une fusion conserve l’UUID source, ses traductions et synonymes, archive la source et redirige la vue `resolved_choice` vers une cible active de la même liste au moment de la fusion. Les cellules existantes gardent leur lien original. La fusion est irréversible dans l’interface.
- **Limites** — Le formulaire configure les définitions. Les affectations et l’héritage complet relèvent du lot 4, la saisie des réponses et lignes composées du lot 5. Les exclusions sont testées au niveau métier en attendant ces sélecteurs. Les champs dynamiques généralisés relèvent du lot 9.

**Recette du lot 2** — Compilation, 62 tests et trois parcours Electron réussis sur profils temporaires. Le parcours articles couvre la création d’une liste extensible, l’ajout d’une option depuis la fiche et le rattachement d’une propriété. Les tests SQLite couvrent les six types, le refus d’une liste fermée depuis la fiche, l’isolation, les restrictions et la conservation d’une cellule lors d’une fusion. Les deux catalogues fictifs issus de `8e1c160` donnent les mêmes articles et journaux après migration depuis 3 ou depuis 4 et réouverture en 5.

## 6. Mesures et unités

Le [passage de 5 à 6](sql/migrate-v5-v6.sql) complète les grandeurs existantes sans changer les identités de l’ohm et du kilogramme. Le contrôle par empreinte vérifie toutes les anciennes lignes avant et après ajout des unités. Les catalogues de schéma 1 à 5 utilisent la même procédure de sauvegarde sur disque.

- `unit_scale` conserve les facteurs et décalages sous forme décimale ou fractionnaire. Les conversions utilisent des rapports d’entiers, y compris pour les écarts de température. Le radian utilise π à 34 chiffres significatifs. Les coefficients fournis et personnalisés sont immuables dans cette version.
- `numeric_policy` fixe par version de propriété la forme numérique, les limites en unité de référence, la distinction entre température et écart, et la précision d’affichage. Les définitions de comparaison du schéma 5 restent lisibles. Un changement de grandeur efface les limites du formulaire pour éviter une réinterprétation.
- `measurement_input` rattache la saisie d’origine et son unité à la cellule numérique. Pour la compatibilité avec la fiche et son journal, l’impédance normalisée reste un nombre SQLite REAL en ohms. Le texte source est conservé séparément pour les nouvelles mesures. Les anciennes valeurs ne reçoivent aucune précision inventée.
- Le [moteur de comparaison](../desktop/measures.ts) distingue nominale, couverture, inclusion et chevauchement. Une approximation ne garantit pas un intervalle. L’affichage arrondit après les contrôles et augmente la précision si une valeur non nulle apparaissait comme zéro.

**Périmètre** — Le dictionnaire permet de simuler les six formes et les quatre modes de tolérance. Seule l’impédance est déjà reliée à la saisie technique persistante. Les autres réponses arriveront au lot 5, les filtres techniques du catalogue au lot 9. Les règles logistiques de stockage en mm et kg sont conservées.

**Recette du lot 3** — Compilation, 69 tests et trois parcours Electron réussis sur profils temporaires. Vérifications ciblées des migrations 1 à 5, de la plage 60 Hz à 20 kHz, des températures, des bornes exclues, des tolérances, d’une unité personnalisée et de la correction d’impédance avec relecture et restauration.

## 7. Nomenclature et reclassement

La [migration 6 → 7](sql/migrate-v6-v7.sql) complète `property_rule` et `rule_setting` avec `rule_limits`. Une limite absente est héritée. Le retrait explicite du maximum est distinct du zéro. La réintégration d’un ajout direct face à une exclusion est rattachée à la famille choisie.

Le [moteur commun](../desktop/nomenclature.ts) résout les réglages par UUID depuis le catalogue jusqu’à la fiche. Une surcharge inapplicable reste enregistrée et suspendue. Si un maximum local contredit un nouveau minimum familial, seul le maximum local est suspendu, et inversement. Une dérogation à une obligation est signalée dans l’aperçu. L’utilisateur peut reprendre l’exigence familiale ou conserver la dérogation à l’enregistrement.

Le reclassement ne déplace aucune cellule. L’état hors nomenclature se déduit des règles et des occurrences. Les valeurs compatibles redeviennent actives au retour, sauf exclusion. Les contrôles portent sur les obligations, les cardinalités, les cellules manquantes et les options interdites. Une erreur autorise le brouillon et bloque une nouvelle validation. Une unité d’affichage seule conserve la mesure et le statut.

L’adaptateur contrôle la révision et le jeton du catalogue, puis inscrit les décisions et les états avant/après dans le journal de la fiche avec le classement. Une règle de famille partagée actualise les fiches touchées dans une seule transaction. Les familles secondaires ne participent pas au calcul.

**Périmètre** — La nomenclature présente les définitions du dictionnaire. L’impédance est déjà reliée à la saisie et à l’affichage de la fiche. Les autres champs simulés restent distincts des occurrences SQLite jusqu’au lot 5. Les tests de cardinalité et d’options utilisent des lignes fictives créées par les tests.

**Recette du lot 4** — Compilation, 76 tests et trois parcours Electron réussis sur profils temporaires. Vérifications des migrations 1 à 6, de l’annulation du reclassement, du retour sans perte de cellules, des limites suspendues, des exclusions locales, des choix incompatibles et du rejet atomique des modifications périmées.

## 8. Valeurs et justificatifs

La [migration 7 → 8](sql/migrate-v7-v8.sql) conserve les occurrences historiques. Pour les nouvelles réponses, `answer_row` complète `property_occurrence` et `answer_cell` identifie chaque rôle. Les attributs spécifiques au type et les métadonnées sont des objets JSON contrôlés par le service. `technical_identity` réserve l’identité, la propriété, la ligne parente et le rôle après suppression pour permettre une restauration sûre.

`definition_policy` conserve les révisions des rôles, exigences et formules. `evidence_version` conserve chaque version immuable d’un justificatif. `impedance_control` complète la mesure existante sans la recopier. Le journal de fiche porte les instantanés et les traces de calcul. Voir les [recettes des lots 5 à 10](technique-0.3.md).

Les expressions structurées, variantes par UUID de famille et calculs de rôles sont optionnels dans les politiques versionnées du schéma 8. Les anciennes formules restent lisibles. Les résultats par ligne sont recalculés à partir des entrées et conservés dans les traces du journal. Les sélecteurs de présentation conservent le type d’agrégat et, le cas échéant, l’UUID du rôle. Aucune nouvelle colonne ni réécriture des catalogues déjà en schéma 8.
