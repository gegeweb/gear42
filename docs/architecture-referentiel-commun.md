# Architecture cible du référentiel commun

État : principe de base commune validé par le mainteneur; schéma physique, adaptateurs et migration non implémentés. Ce document décrit une cible et des propositions à arbitrer. Il ne qualifie aucun moteur autre que SQLite.

## Décisions validées et limites

- Une installation Gear42 utilise un référentiel commun contenant plusieurs catalogues.
- Une référence technique a une identité stable, indépendante de ses appartenances. Ses données fondamentales ne sont stockées qu’une fois et une correction validée est visible par tous les catalogues qui l’utilisent.
- Un catalogue contient des appartenances. Il peut activer/afficher une référence et porter les données de classement et les relations contextuelles.
- Toutes les associations entre références sont limitées à un seul catalogue et à des références actives dans ce catalogue.
- Un nouveau référentiel est initialisé avec au moins un catalogue. SQLite reste le moteur par défaut. L’architecture doit pouvoir accueillir d’autres moteurs relationnels, sans prétendre qu’ils sont déjà pris en charge.
- Le stockage de travail, la sauvegarde complète, l’export autonome de catalogue et l’échange tabulaire sont des contrats distincts. Un catalogue exporté peut embarquer les références communes exactes dont il dépend.
- Les catalogues et données réels ne sont pas modifiés dans le chantier de conception. Aucune refonte de persistance ni migration structurelle n’est incluse.

La décision n’établit pas encore la portée de chaque champ, la stratégie exacte d’identité fabricant, le format d’archive, l’interface de connexion ou la technologie d’abstraction. Ces points sont identifiés comme arbitrages ci-dessous.

## Schéma conceptuel

```mermaid
erDiagram
    REPOSITORY ||--|{ CATALOG : contains
    REPOSITORY ||--o{ TECHNICAL_REFERENCE : owns
    TECHNICAL_REFERENCE ||--o{ MEMBERSHIP : appears_in
    CATALOG ||--o{ MEMBERSHIP : contains
    CATALOG ||--o{ FAMILY : classifies
    FAMILY o|--o{ FAMILY : parent_of
    MEMBERSHIP ||--o| PRIMARY_CLASSIFICATION : has
    FAMILY ||--o{ PRIMARY_CLASSIFICATION : classifies
    MEMBERSHIP }o--o{ FAMILY : secondary_classification
    TECHNICAL_REFERENCE ||--o{ TECHNICAL_VALUE : has
    TECHNICAL_PROPERTY ||--o{ TECHNICAL_VALUE : defines
    TECHNICAL_REFERENCE ||--o{ TECHNICAL_REVISION : revises
    TECHNICAL_REVISION ||--o{ VALUE_REVISION : records
    TECHNICAL_VALUE ||--o{ VALUE_REVISION : changes
    TECHNICAL_VALUE ||--o{ PROVENANCE : supported_by
    TECHNICAL_PROPERTY ||--o{ APPLICABILITY : constrained_by
    FAMILY o|--o{ APPLICABILITY : scopes
    MEMBERSHIP o|--o{ APPLICABILITY : overrides
    MEMBERSHIP ||--o{ CONTEXT_RELATION : owns
    CONTEXT_RELATION }o--|| MEMBERSHIP : relates_to
    TECHNICAL_REFERENCE ||--o{ MEDIA_DOCUMENT : documents
    MEMBERSHIP ||--o{ MEDIA_DOCUMENT : presents
    TECHNICAL_REFERENCE ||--o{ EXTERNAL_IDENTIFIER : identified_by
    MEMBERSHIP ||--o{ EXTERNAL_IDENTIFIER : identified_by
```

Cardinalités et contraintes principales proposées :

- Un référentiel contient au moins un catalogue. Une référence peut ne pas encore appartenir à un catalogue; elle peut avoir plusieurs appartenances. Le maintien d’un catalogue minimum est garanti par le service métier et, autant que possible, une transaction, car une contrainte SQL ordinaire ne peut pas protéger seule un minimum de lignes lors de suppressions concurrentes.
- Une appartenance a une clé stable, référence un seul catalogue et une seule référence technique, et porte un état métier minimal `active` ou `inactive`. L’activation n’implique ni possession ni disponibilité. La nécessité d’un état distinct de visibilité reste à arbitrer.
- Une famille appartient à un catalogue. Une appartenance a au plus une famille principale et peut avoir plusieurs familles secondaires. Les classements locaux ne modifient pas l’identité technique.
- Une relation contextuelle a un catalogue propriétaire et deux appartenances de ce catalogue. Une contrainte de service et d’intégrité vérifie que les deux appartiennent à ce catalogue et sont actives à la création. Une référence d’un autre catalogue ne peut pas être une extrémité implicite.
- Une capacité de conditionnement est portée par une relation contextuelle et est un entier positif si elle est renseignée. Les quantités de composition ou simulation gardent leur portée propre.
- Toute révision technique est append-only et relie une modification à ses valeurs, source/provenance, auteur ou origine, horodatage et état de validation. Une mise à jour commune incrémente une révision canonique unique.
- Suppression d’une appartenance ne supprime pas automatiquement la référence commune. Suppression définitive d’une référence est refusée tant que des appartenances ou révisions dépendantes existent, sauf politique d’archivage explicitement validée.
- Les clés externes sont composées d’un espace de noms, d’une portée et d’une valeur. Un nom ou une désignation seule ne constitue pas une identité.

Les noms de tables sont conceptuels. Ils ne constituent pas un DDL cible.

## Cycle de vie des catalogues et appartenances

1. Initialiser un référentiel avec SQLite par défaut et créer atomiquement son premier catalogue.
2. Créer d’autres catalogues dans la même base. Un catalogue peut être vide; le référentiel commun peut également avoir des références sans appartenance, si cette option est confirmée.
3. Créer une référence depuis un catalogue : écrire l’identité technique commune et, dans la même transaction, créer son appartenance active au catalogue courant.
4. Affecter une référence existante : sélectionner son identité stable puis créer une appartenance distincte avec code interne et classement locaux. Toute modification technique affichée dans cette fiche reste commune et doit indiquer sa portée multi-catalogue.
5. Désactiver ou retirer une appartenance : conserver la référence commune. Préserver les associations historiques, mais les rendre inactives/inexploitables tant que leurs membres requis ne sont pas tous actifs. La restauration éventuelle à la réactivation demande un arbitrage sur les associations obsolètes et supprimées.
6. Supprimer un catalogue : retirer ses appartenances et relations contextuelles selon une politique transactionnelle, sans supprimer une référence qui a d’autres appartenances. Le sort des médias et documents sans autre usage doit être traité par référence, provenance et droits.

La « suppression » utilisateur doit être distinguée de l’archivage de référence et du retrait d’une appartenance. Il reste à décider si le retrait est réversible, comment les publications historiques restent reproductibles et quelle action est permise lorsqu’une référence sans appartenance est encore liée à des documents ou révisions.

### Associations et activation

Une association se crée seulement si les deux appartenances actives existent dans le même catalogue. Cette invariance doit être garantie par l’API métier transactionnelle; une simple vérification React ne suffit pas. Pour prévenir les courses, la transaction relit les états et les références sous contrainte/verrou approprié au moteur. La désactivation d’une extrémité n’efface pas en silence les associations, compositions, révisions ni publications passées. Le système doit soit marquer les relations comme suspendues et expliquer leur reprise, soit exiger le traitement préalable des relations; ce choix est ouvert.

Les associations fabricant sourcées (par exemple une compatibilité publiée par un constructeur) sont des faits techniques documentés. Les relations sélectionnées pour un usage, une composition ou une publication restent contextuelles. Leur représentation distincte et leur duplication éventuelle entre catalogues sont à arbitrer.

## Matrice de portée des données

| Groupe                                                  | Portée cible provisoire                                               | Analyse et arbitrage                                                                                                          |
| ------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Identité stable et historique de révisions techniques   | Référentiel / référence commune                                       | UUID ou identifiant opaque stable; variante et révision fabricant à distinguer                                                |
| Nature, marque, SKU fabricant, identification fabricant | Commune                                                               | Clarifier les marques génériques/internes et les références sans SKU                                                          |
| Désignation fabricant                                   | Commune candidate                                                     | Distinguer une désignation source d’un libellé de catalogue                                                                   |
| Code article interne, alias locaux                      | Appartenance au catalogue                                             | Unicité et génération par catalogue; conserver les anciens identifiants comme correspondances                                 |
| Poids, dimensions et autres valeurs techniques sourcées | Référence commune                                                     | Valeur, unité, source, historique et validation doivent être atomiques                                                        |
| Propriétés, unités, choix et nomenclatures              | Arbitrage entre vocabulaire commun et paramétrage local               | Un identifiant de propriété doit être stable; concepts techniques partagés et correspondance aux familles locales à concevoir |
| Famille principale et secondaires                       | Appartenance                                                          | Les taxonomies diffèrent; elles ne peuvent seules définir l’applicabilité commune                                             |
| Règle d’applicabilité                                   | Propriété commune, profil de vocabulaire, appartenance ou combinaison | Définir où se trouvent les règles universelles et exceptions locales sans altérer la valeur commune                           |
| Sources et provenance des caractéristiques              | Référence commune candidate                                           | Garder les preuves attachées à la révision exacte; décider si notes internes sont privées au catalogue                        |
| Compatibilité fabricant documentée                      | Référence commune candidate                                           | Source et périmètre fabricant requis                                                                                          |
| Associations, conditionnements, compositions et besoins | Relation propre au catalogue                                          | Les deux extrémités doivent être actives dans ce catalogue                                                                    |
| Médias et documents fabricant                           | Référence commune candidate                                           | Droits, langues, révisions et conservation                                                                                    |
| Médias éditoriaux, crédits ou documents locaux          | Catalogue/appartenance                                                | Distinguer média partagé d’un choix de publication local                                                                      |
| Paramètres de publication et public/interne             | Catalogue ou appartenance                                             | Les exports doivent respecter la portée locale et la révision publiée                                                         |
| Valeur indicative et informations douanières            | Ouvert, probablement catalogue et daté                                | Origine, destination, date et contexte documentaire peuvent différer                                                          |
| Identifiants externes                                   | Référence ou appartenance selon namespace                             | Stocker système, portée, valeur et historique; pas de rapprochement approximatif                                              |
| Paramètres de connexion, préférences et modèle IA       | Installation/utilisateur                                              | Hors référentiel métier; secrets dans le stockage système sécurisé                                                            |
| Cache d’enrichissement, calculs et aperçus              | Temporaire, indexé par identité et révision                           | Ne pas traiter une proposition/cache comme une donnée validée                                                                 |

## Architecture applicative proposée

```mermaid
flowchart LR
    UI[React renderer] -->|contrats IPC typés| PRELOAD[Preload isolé]
    PRELOAD --> MAIN[Processus principal Electron]
    MAIN --> APP[Services applicatifs et règles métier]
    APP --> PORTS[Ports de persistance / unités de travail]
    PORTS --> SQLA[Adaptateur SQLite]
    PORTS -. futurs adaptateurs qualifiés .-> SQLB[MariaDB / MySQL]
    PORTS -. futurs adaptateurs qualifiés .-> SQLC[PostgreSQL / SQL Server]
    SQLA --> DB[(Référentiel commun)]
    SQLB -.-> REMOTE[(Référentiel relationnel)]
    SQLC -.-> REMOTE
    APP --> EXCHANGE[Services d’échange]
    EXCHANGE --> CSV[Adaptateur CSV]
    EXCHANGE --> XLSX[Adaptateur XLSX]
    EXCHANGE -. à implémenter .-> ODS[Adaptateur ODS]
    APP --> ENR[Pipeline d’enrichissement]
    ENR --> SECRETS[Gestion sécurisée des secrets]
    APP --> PDF[Publication documentaire]
    MIG[Migrations versionnées par moteur] --> SQLA
    MIG -.-> SQLB
    MIG -.-> SQLC
```

Le renderer ne reçoit ni handle de base, ni SQL, ni secret. Les services applicatifs reçoivent des ports métier et un contexte transactionnel explicite. Les adaptateurs gèrent les requêtes dialectales, contraintes, conversions de types, erreurs, pagination et migrations. Les adaptateurs CSV/XLSX/ODS fournissent une représentation tabulaire à un service de mapping indépendant; import, enrichissement et génération PDF consomment les contrats métier, pas le pilote SQL.

La base actuelle n’est pas déjà abstraite de cette manière. `desktop/sqlite.ts` expose l’implémentation `SQLite` et plusieurs modules importent directement `DatabaseSync` / `node:sqlite` ou acceptent `DatabaseSync`. Le service `Repository` de `desktop/service.ts` est un contrat applicatif général, mais les use cases et stores sont étroitement liés aux synchrones `prepare`, aux types SQLite et à des primitives propres à SQLite. La plupart des requêtes sont dans les services/stores plutôt que derrière un port unitaire commun. Les sauvegardes, migrations et recherche sont explicitement SQLite.

### Options de persistance

| Option                                                   | Avantages                                                                                                         | Limites et coûts                                                                                                                                               | Avis                                                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Pilotes natifs par moteur, SQL spécialisé                | Contrôle des transactions, index et capacités propres; bonne visibilité des performances                          | SQL et migrations répétés; plusieurs drivers et matrices packaging; le service ne peut plus être synchrone et identique                                        | À garder pour l’implémentation de chaque adaptateur, pas comme API métier |
| Ports/repositories internes avec adaptateurs spécialisés | Règles métier indépendantes, dépendances contenues, invariants testables par contrat, choix de dialecte explicite | Il faut extraire progressivement les requêtes et définir transaction, erreurs, pagination et opérations atomiques                                              | **Recommandé** comme frontière stable                                     |
| Query builder                                            | Typage et génération de dialecte, SQL encore contrôlable, abstraction moins haute qu’un ORM                       | Le builder ne gomme pas toutes les différences; migrations, recherche, transactions, drivers et packaging restent à qualifier                                  | À évaluer dans une tranche technique isolée avant dépendance              |
| ORM                                                      | Mapping relationnel et migrations peuvent accélérer des parcours courants                                         | Risque de masquer les transactions/scopes complexes et d’imposer un modèle; plusieurs adaptateurs/clients; poids, génération et packaging Electron à qualifier | Aucun choix recommandé sans prototype comparatif                          |

Recommandation de progression : préserver d’abord les règles métier, remplacer les signatures `DatabaseSync` par des contrats d’opérations et d’unités de travail au rythme des domaines, et garder l’adaptateur SQLite comme premier backend. Ne pas exposer un « handle SQL générique » aux services. Mesurer la complexité d’un second moteur sur un domaine représentatif avant d’arrêter builder/ORM/pilotes. Toute dépendance de pilote ou d’abstraction requiert évaluation de licence, maintenance, sécurité, Electron/macOS/Windows/Linux, secrets, TLS, migrations et tests de contrat.

Les services actuels sont majoritairement synchrones, utilisent transactions `BEGIN IMMEDIATE`, `RETURNING`, `ON CONFLICT`, index partiels, `STRICT`, `PRAGMA`, FTS et triggers SQLite. Les moteurs distants impliquent des opérations réseau asynchrones, délais, annulations, erreurs de connexion et accès concurrents multi-clients. Une conversion synchrone triviale ne suffira pas. Prévoir des ports async, des transactions courtes, des révisions optimistes pour éditions multi-fenêtres/clients, des contraintes SQL pour invariants et une politique de retry limitée aux erreurs transitoires sans rejouer une opération non idempotente.

SQLite reste premier et seul moteur qualifié. La séquence proposée est : SQLite commun; abstraction testée au-dessus de SQLite; prototype d’un backend serveur sur une copie synthétique; qualification de ce moteur; puis étude d’autres dialectes. MariaDB/MySQL, PostgreSQL et SQL Server sont des cibles d’étude, sans promesse de support V1 avant mesure des coûts, packaging et tests. Choisir l’ordre de ces moteurs reste un arbitrage produit.

## Migration depuis les catalogues existants

La migration structurelle est distincte de 15→16, qui ne supprime que la règle globale d’impédance. Une migration future vers le référentiel commun ne reçoit pas encore de numéro de schéma.

Étapes proposées pour étude et prototype sur copies :

1. Inventorier et vérifier les sauvegardes source; figer leurs hashes et versions; créer une base de staging jetable.
2. Migrer chaque catalogue comme espace de noms distinct, en conservant UUID locaux comme correspondances d’origine et en préservant tous les journaux, valeurs, médias et liens.
3. Construire un rapport des rapprochements candidats par preuves structurées (marque, SKU exact, variantes, dimensions, sources), sans fusion automatique par nom ou similarité seule.
4. Présenter les doublons, contradictions, familles/dictionnaires divergents et historiques concurrents; demander une décision explicite pour chaque rapprochement qui fusionnerait les données communes.
5. Pour les données communes retenues, créer une identité stable et fusionner les révisions sans écraser les preuves. Pour les non résolues, importer des références distinctes; une fusion ultérieure reste contrôlée et auditée.
6. Créer les appartenances par catalogue, puis reconstruire toutes les associations avec vérification que leurs deux extrémités sont membres du même catalogue. Ne transférer aucune association entre catalogues.
7. Comparer les totaux, contraintes, hashes média, historiques, rapports d’orphelins et résultats de publications. Rendre le staging lisible et qualifiable avant bascule.
8. La bascule réelle, le gel d’écritures, la stratégie de double écriture éventuelle et le retour arrière nécessitent une décision dédiée. Un journal de mapping et la conservation des originaux sont obligatoires pour retour arrière.

Les cas ambigus (SKU réutilisé, générique, fabrication interne, révision fabricant, familles incompatibles, valeur technique contradictoire) restent séparés jusqu’à arbitrage. Le retour arrière le plus sûr avant adoption est de conserver la base source intacte et de jeter entièrement le staging; après bascule, un export réversible des modifications ou une période d’archivage doit être conçue. Aucune étape ne doit modifier les catalogues réels dans le présent chantier.

## Sauvegarde, restauration et portabilité

- **Sauvegarde globale :** snapshot cohérent de base et médias/documents, avec version de format, révision, empreintes et manifeste. Adaptateur technique par moteur; ne pas copier un fichier actif de façon non sûre.
- **Export autonome de catalogue :** projection transactionnelle incluant appartenances, données propres, références communes exactes et révisions/provenances utilisées, associations, définitions nécessaires, médias utilisés et manifeste. Le paquet n’inclut aucun secret de connexion ou d’API.
- **Import/restauration dans une base existante :** prévisualiser identités, révisions, conflits et liens; conserver l’état actuel; ne jamais écraser une donnée commune validée sans décision et nouvelle révision explicite.
- **Restauration globale :** remplacement uniquement dans un parcours explicitement autorisé et sur cible choisie; vérifier empreintes et intégrité avant ouverture. Le mécanisme de sauvegarde natif peut différer par moteur, mais archive portable et contrat Gear42 ne doivent pas en dépendre.
- **CSV/XLSX/ODS :** échanges tabulaires avec mapping; ils ne sont ni sauvegardes transactionnelles complètes ni paquets autonomes de catalogue.

Le maintien d’une archive autonome ne contredit donc pas la base commune : le catalogue exporté embarque un instantané des dépendances communes requises, sans répéter ces données dans la base active. Les conflits de réimport sont résolus par identité et révision, jamais par remplacement silencieux. Le format, les signatures ou autres garanties d’intégrité, les extensions et compatibilités restent à spécifier.

## Configuration et menus

### Configuration générale

Une fenêtre ou page dédiée, accessible depuis le menu natif, doit être hors du catalogue courant et séparer : préférences utilisateur (langue, apparence), connexion au référentiel, réglages propres au référentiel/catalogue, configuration d’enrichissement et secrets. Le choix du moteur est distinct du catalogue actif; une connexion contient plusieurs catalogues. Le renderer reçoit des états expurgés (configuré, testé, erreur), jamais mot de passe, DSN sensible ou clé.

Parcours proposé : choisir SQLite ou moteur implémenté; fournir paramètres; vérifier syntaxe locale; tester connectivité; distinguer connexion, authentification, autorisation, version de schéma et initialisation; confirmer explicitement toute initialisation; ne jamais migrer une cible distante à l’ouverture. Hors ligne, expliquer l’état, permettre la sélection d’une autre connexion ou la fermeture propre, sans créer une base de secours implicite.

LangSearch et OpenAI sont aujourd’hui configurés dans Référentiels (modèle via préférence `userData`, clés via stockage sécurisé); la préférence de modèle est globale à l’installation et la clé n’est pas dans le renderer. Déplacer leur accès visuel dans Paramètres doit réutiliser ces services et leurs protections. Configuration multi-fournisseur, profils et éditeur de prompts sont post-V1. Aucun fournisseur, clé ou appel réel n’est ajouté dans le présent chantier.

### Barre de menus native

État réel : menu application avec À propos/quitter, Fichier avec CSV/XLSX et autres échanges, menus natifs Édition/Vue et Fenêtre. Pas de menu dédié Catalogue, Configuration ni menu Aide complet. Cible à examiner : Application (À propos, Préférences/Paramètres, Quitter), Fichier (catalogue, article, imports/exports, sauvegarde/restauration avec sous-menus global/catalogue/sélection), Édition natif, Catalogue (sélection, propriétés, références actives, familles, nomenclature), Configuration, Fenêtre, Aide. Éviter les doublons selon les conventions macOS/Windows/Linux. Ne pas afficher annuler, restaurer ou nouvelle action tant que le service correspondant n’est pas disponible. Les menus réutilisent les mêmes commandes/services IPC que l’interface et se désactivent selon connexion, catalogue, sélection et modifications non enregistrées.

## Formats, adaptateurs et mapping

| Format                 | État observé                                           | Décision/cible                                                                                                          |
| ---------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| CSV                    | Implémenté, import/export et parcours testé            | Maintenir l’adaptateur                                                                                                  |
| XLSX                   | Implémenté derrière worker, limites et tests existants | Maintenir l’adaptateur                                                                                                  |
| ODS                    | Aucun adaptateur, menu ou test trouvé                  | Retenu comme format cible, non supporté aujourd’hui; étudier bibliothèque/licence et qualifier avant d’annoncer support |
| XLS binaire historique | Lecteur refuse les fichiers binaires/renommés          | Hors périmètre, pas de dépendance ajoutée                                                                               |

La passe de complétude CSV/XLSX doit couvrir les dimensions et motifs d’identification manquants, sans inventer des correspondances fabricant ni écraser silencieusement les vides. Elle devra se faire avec le mapping et le modèle commun conçus ensemble, pas par un second format métier provisoire. Préserver PDF, médias et archives Gear42, distincts des tableurs.

Pipeline d’import proposé : adaptateur lecteur (dialecte, feuille, encodage, limites, cellules) → table canonique (texte/nombres/formules contrôlées) → mapping versionné → normalisation/unité → rapprochement d’identités → validation métier → prévisualisation des créations/modifications/affectations/conflits → action transactionnelle du service → rapport. L’écriture suit le contrôle de révision et les ports de persistance, jamais le moteur directement depuis le renderer.

Le mapping doit ignorer une colonne explicitement, détecter les colonnes ambiguës, préserver identifiants texte et zéros initiaux, signaler conversions, distinguer absent/vide/effacement/0/faux/non applicable, permettre des conversions unitaires explicites et ne jamais intégrer stock/disponibilité. Les profils peuvent être réutilisés entre formats s’ils produisent la même représentation intermédiaire; leurs versions de mapping et prévisualisations doivent rester traçables. XLSX/ODS : feuille, types/cellules, valeurs calculées et refus de macro/liens exécutables; CSV : séparateur, BOM, encodage, guillemets et multilignes. Aucun contenu externe ne doit être exécuté.

## Enrichissement, publication et API

Les propositions de poids et dimensions ciblent les champs intrinsèques communs, gardent unité, source, extrait et révision et attendent une décision humaine. Le pipeline ne crée pas de propriété dynamique en doublon. Le contrôle final doit comparer la révision commune courante avant application. Le cache est indexé par identité technique et révision, avec portée de catalogue si le contexte influence la recherche ou l’applicabilité. Les publications capturent la révision technique et les choix locaux d’audience/médias afin que les documents restent explicables après une correction.

L’API V2/V3 pourra exposer identifiants, catalogues/références, propriétés et unités versionnées, révisions, provenance et associations pertinentes. Gear42 reste autorité des données techniques validées; les imports d’écritures tierces doivent créer propositions ou opérations contrôlées. Pas d’API, serveur ou connecteur implémenté ici.

## Isolation et qualification des données

Avant toute qualification de bundle/macOS ou migration, un profil explicitement isolé doit rediriger et vérifier userData, sessionData, catalogues, base, médias, cache, préférences, logs et paramètres de connexion. Il doit refuser tout chemin de production, utiliser comptes fictifs, fournisseurs simulés, aucun secret réel et afficher l’environnement actif. Une vérification doit contrôler les chemins résolus avant une écriture et confirmer par inspection qu’aucun artefact n’est apparu dans l’environnement productif. `HOME` temporaire seul est insuffisant, conformément au constat du parcours macOS local. Ce chantier est un prérequis, séparé du jalon fonctionnel et de la refonte.

## Critères de qualification futurs

- Tests de contrat identiques par adaptateur : intégrité, transactions, révisions optimistes, annulation, erreurs, pagination, contraintes multi-catalogues, migration et concurrence.
- Deux catalogues partagent une référence technique; une correction validée apparaît partout; leurs codes, familles, publications et associations restent distincts.
- Association refusée si l’autre appartenance est absente, inactive ou dans un catalogue différent, y compris via appels de service concurrents.
- Export autonome, import à l’identique, restauration globale, conflits de révision, hash médias et retour arrière qualifiés sur copies isolées.
- Qualification des nouveaux drivers et packaging Electron sur chaque OS/architecture annoncés; aucun support déclaré sur simple compilation.
- Tests de bout en bout pour CSV/XLSX/ODS, profils de mapping, champs physiques, exemptions SKU, propriétés, valeurs vides et sources.
- Recette performance avec jeux synthétiques définis et mesures reproductibles avant seuils d’acceptation.

## Arbitrages à planifier

1. Identité technique : modèle, variante, SKU réutilisé, révision fabricant, générique et fabrication interne.
2. Vocabulaire technique partagé, unités, familles, nomenclature et applicabilité face aux taxonomies locales.
3. Portée exacte des désignations, historiques, médias/documents, compatibilités, valeur indicative, origine/douane et décision de validation.
4. Sens métier d’inactif, visibilité, retrait, associations suspendues/réactivées et références communes sans appartenance.
5. Authentification/autorisation pour moteurs distants, chiffrement/TLS, comptes, rôles, connexions concurrentes et fonctionnement sans connexion.
6. Architecture de ports asynchrones, solution de requêtes éventuelle et premier moteur distant à prototyper.
7. Format d’archive autonome, signature/integrité, règles d’import, compatibilité et restauration d’une ancienne révision.
8. Ordre des moteurs envisagés avant V1 et critères concrets de support.
9. Périmètre exact de menus, propriétés du catalogue et configuration par plateforme.
