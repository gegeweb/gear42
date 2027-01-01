# Consolidation du modèle article et référentiel partagé

État au 1er janvier 2027 · étude préalable à la poursuite de 0.11.0

## État constaté

Avant cette correction, la version 0.10.0 utilisait une base SQLite par catalogue (schéma 15). Le correctif d’applicabilité ajoute le schéma 16 sans changer la version applicative. `article` et les mesures intrinsèques (dont poids net et dimensions) sont persistés localement. Les propriétés techniques sont dans le dictionnaire, les occurrences/réponses et les règles héritées de la famille principale. Les sources et décisions d’enrichissement, les révisions, les associations, les profils logistiques, les compositions et les règles de publication sont également stockés dans la base du catalogue. Les sauvegardes 0.8 restaurent un catalogue autonome sous un nouvel identifiant.

L’identité fabricant (marque, SKU et désignation) est actuellement dans chaque catalogue; aucune identité de référence partagée stable n’existe. Le SKU seul ne suffit pas à identifier sûrement une variante ou une révision. Les identifiants techniques d’article sont des UUID locaux au catalogue. Les imports/exports complets décrivent des catalogues, mais ne fournissent pas de graphe partagé ni de résolution d’identité globale.

La quantité n’est pas une colonne intrinsèque de `article`. Les quantités persistées observées sont attachées aux relations de composition/besoin, aux contenus de chargement/configurations et aux demandes de calcul. La capacité `PACKAGED_IN` appartient à la relation. La valeur indicative est conservée dans le profil logistique; l’interface de valeur proposait un total calculé avec une quantité de simulation, désormais retiré de ce bloc. Aucune quantité historique n’est transférée automatiquement.

Le poids net et les dimensions sont déjà des mesures physiques séparées des propriétés dynamiques. L’interface les saisissait toutefois dans Logistique, ce qui contredisait leur nature intrinsèque et créait une frontière de saisie peu claire. Les dimensions sont stockées en mm; la présentation des conditionnements peut les afficher en cm sans conversion de stockage. La nature Matériel est déjà la valeur par défaut de création.

Le classement dans une famille est stocké comme un identifiant de famille, sans contrainte de feuille dans le modèle; l’héritage remonte les ancêtres. Les familles secondaires ne participent pas à cet héritage. Une famille intermédiaire est donc un classement valide en principe, mais il faut qualifier les filtres de descendants et l’ergonomie de sélection sur le parcours UI.

L’impédance est un identifiant de propriété stable dans le dictionnaire, avec valeurs et provenance dans les structures existantes. L’évaluation autorise une valeur existante même en l’absence de règle familiale, ce qui conserve des données historiques; en l’absence de règle, elle n’est pas déclarée applicable. Le groupe de présentation et l’applicabilité sont deux axes distincts dans l’implémentation. Le dictionnaire d’un catalogue neuf ne contient que trois propriétés (impédance, poids net intrinsèque, SPL maximal); le poids n’est pas dupliqué dans le dictionnaire. Le groupe Électricité ne contient ici que l’impédance, et le SPL maximal n’a pas de groupe. Cet échantillon ne permet pas de conclure à une autre erreur de classement dans les catalogues du mainteneur.

## Corrections appliquées dans ce chantier

- À la validation, une fiche de nature Matériel exige un poids net et les trois dimensions, chacune finie et strictement positive. Les articles immatériels et les fiches enregistrées en cours de constitution ne sont pas soumis à cette exigence de validation matérielle.
- Le total lié à la quantité de simulation a été retiré du bloc « Valeur et devise ». Les totaux explicitement multiproduits restent possibles dans les calculateurs et documents qui portent leur propre demande.
- Le formulaire des caractéristiques physiques est dans Technique; Logistique réutilise le poids net et les dimensions en lecture seule et conserve l’édition des dimensions intérieures/utiles propres au conditionnement. Les dimensions des conditionnements restent stockées en mm et s’affichent en cm.
- Le README, les consignes persistantes et les documents de conception explicitent l’absence de quantité intrinsèque, l’exclusion permanente stock/parc et l’orientation d’interopérabilité.

Ces changements n’exigent pas de migration SQLite. Les données existantes, valeurs nulles, historiques, identifiants de propriétés, sources et révisions sont conservés. L’impédance reste une propriété du dictionnaire avec mécanisme d’applicabilité par héritage; les propriétés sans règle applicable ne sont pas déclarées communes par défaut. Une règle de famille intermédiaire s’hérite par ses descendants. La revue des familles audio réelles du mainteneur et le paramétrage explicite des familles pertinentes restent une recette métier, car les noms et arborescences d’un catalogue ne sont pas disponibles ici. Aucun automatisme ne requalifie toutes les familles électriques ou audio.

## Quantités : sémantique observée

| Emplacement                               | Sens                                                         | Décision                                   |
| ----------------------------------------- | ------------------------------------------------------------ | ------------------------------------------ |
| Relation `PACKAGED_IN` / `capacity`       | Capacité maximale de ce conditionnement pour cette référence | Entier positif, contextuel à l’association |
| Composition d’ensemble                    | Nombre d’éléments constitutifs                               | Conserver                                  |
| Besoin, ligne de chargement ou simulation | Demande théorique d’un calcul/document                       | Conserver dans son contexte                |
| Quantité de stock/parc                    | Possession, disponibilité ou mouvement                       | Exclue définitivement                      |
| Valeur indicative de la référence         | Montant unitaire documentaire et devise                      | Conserver sans multiplication intrinsèque  |

Les champs `quantity` des schémas relationnels plus anciens et les alias d’échange ne sont pas supprimés au titre de cette étude. Leur sémantique varie selon table et format; toute évolution future doit établir une correspondance exacte et préserver les historiques. Une valeur dont la destination n’est pas certaine doit rester intacte.

## Répartition conceptuelle à étudier

**Données candidates communes :** identité stable (distincte du SKU seul), nature, identité fabricant, SKU fabricant avec validité/historique, désignation fabricant, poids/dimensions, réponses techniques et leurs unités, preuves/sources, révisions validées. Une désignation de catalogue pourrait être une surcharge contextuelle, mais le besoin et les règles de résolution restent à arbitrer.

**Données candidates propres au catalogue :** code article interne et ses alias, appartenance et classement (famille principale et secondaires), règles d’applicabilité si les taxonomies divergent, relations et capacités de conditionnement, compositions/besoins, compatibilités contextuelles, paramètres et profils de publication.

**Portée à décider :** les médias et documents peuvent décrire le fabricant (communs) ou être des ressources éditoriales d’un catalogue; les compatibilités peuvent être des assertions fabricant sourcées ou des décisions contextuelles; les valeurs indicatives et douanes sont potentiellement liées à une origine, un contexte et une date; les nomenclatures peuvent être universelles ou locales. Aucune de ces catégories ne doit être déplacée en bloc sans étude de ses usages et publications.

## Applicabilité de l’impédance — correction du schéma 16

Le moteur existant suffit : les règles ont une portée globale, familiale ou article, l’héritage suit les ancêtres et les règles plus proches peuvent ajouter, surcharger ou exclure. Le défaut venait de la règle globale `add` créée dans la migration historique v3→v4, pas d’une limite structurelle.

La migration 15→16 supprime seulement la règle globale `add` de l’impédance et ses réglages/limites. Les règles familiales et article restent intactes. Aucune valeur, unité, identité de propriété, source, provenance, décision ni révision n’est supprimée ou convertie. Les valeurs d’impédance conservées sans règle applicable restent consultables et leur éventuelle applicabilité doit être définie par une règle ciblée. Le test utilise une taxonomie fictive isolée : Audio, Amplification audio, Enceintes passives, Haut-parleurs, Consoles de mixage, une exception Enceintes actives, Éclairage, Structures et Conditionnements. Il établit l’applicabilité uniquement sur trois branches audio pertinentes, l’exclusion de la sous-famille active et l’absence d’applicabilité pour les autres familles et la console. Cette taxonomie n’est pas installée dans les catalogues utilisateur.

## Comparaison architecturale approfondie

Les observations ci-dessous sont fondées sur `desktop/sqlite.ts`, `desktop/migration.ts`, `desktop/catalog-backup.ts`, `desktop/catalog-csv.ts`, `desktop/catalog-xlsx.ts`, `desktop/identification.ts`, `desktop/registry.ts`, les stores de relations, réponses, médias et enrichissement. Aujourd’hui un catalogue a son propre `catalog.sqlite` et son dossier `media/`; les identifiants d’article, nomenclatures, familles, révisions et preuves vivent dans cette base. Le SKU fabricant n’est pas une identité globale, les UUID sont locaux, les contraintes d’unicité sont locales et la sauvegarde v1 copie une base et ses médias. Les exports CSV/XLSX échangent un catalogue sans résoudre une identité technique partagée entre installations.

### A. Une base SQLite commune par installation

- **Unicité et propagation :** une table `technical_reference` fournit une seule identité et une seule révision par référence; les appartenances relient cette référence aux catalogues. Une correction validée est immédiatement visible à toutes les appartenances qui lisent cette ligne. Il n’y a pas de copie synchronisée ni de divergence silencieuse.
- **Cohérence et transactions :** clés étrangères et transactions SQLite couvrent références, révisions et appartenance. Une correction intrinsèque et son événement de révision peuvent être atomiques. Une opération mêlant association de catalogue et donnée commune peut aussi être atomique, avec une politique claire sur les validations requises.
- **Associations, familles, règles :** appartenances et relations restent cataloguées. Les familles et nomenclatures doivent être modélisées avec une portée déclarée. Si deux catalogues ont des taxonomies différentes, l’applicabilité technique commune ne peut pas dépendre naïvement d’un seul `family_id`; elle doit s’appuyer sur des concepts techniques partagés ou une table de correspondance/profil d’applicabilité par appartenance.
- **Révisions, preuves et médias :** les révisions techniques, valeurs, sources et provenance communes sont centralisées. Les décisions éditoriales et validations propres au catalogue restent locales. Les médias fabricant communs et médias éditoriaux locaux doivent être distingués explicitement, même si leurs octets se trouvent dans le même dépôt de fichiers.
- **Sauvegarde et restauration :** une sauvegarde globale est simple et cohérente : un instantané SQLite et son dépôt média. Une sauvegarde de catalogue devient une projection transactionnelle qui inclut ses appartenances, les révisions communes exactes dont il dépend, les associations, les données locales et les médias nécessaires. La restauration peut recréer un catalogue autonome dans l’installation cible ou rattacher ses références à des identités déjà connues après comparaison des révisions.
- **Portabilité et échanges :** l’installation reste centralisée, mais le format de sauvegarde/export peut être indépendant de la persistance. Un paquet autonome peut embarquer les références et révisions exactes, preuves, médias sous licence, associations, familles, nomenclature ou empreintes de dépendances. L’import confronte identités et révisions sans écrasement silencieux.
- **Conflits, migration et performances :** il n’y a pas de conflit de synchronisation local; les conflits viennent d’imports concurrents ou d’installations hors ligne et doivent être arbitrés par révision et provenance. La migration depuis les bases v15 requiert la fusion des dictionnaires/familles, la préservation des UUID locaux comme identifiants d’appartenance/source, la détection de doublons fabricant et une stratégie de conflits; c’est une migration importante. Les lectures inter-catalogues et corrections gagnent en simplicité; écritures, index, sauvegardes et verrous partagent une base croissante. Les charges doivent être mesurées avant d’imposer cette topologie.
- **API ERP :** bonne source technique autoritaire; les identifiants stables et révisions offrent un curseur différentiel naturel. Une API ne doit exposer que les vues autorisées et ne pas déléguer aux consommateurs l’écriture silencieuse des données communes.

### B. Référentiel central et bases SQLite séparées par catalogue

- **Unicité et propagation :** l’unicité est réelle dans le référentiel central, mais chaque catalogue doit y référencer une identité et une révision. Si le catalogue conserve aussi une copie de la valeur, il retombe dans le problème C. Si les lectures consultent le référentiel vivant, une correction est commune mais un catalogue dépend du référentiel disponible.
- **Cohérence et transactions :** SQLite ne fournit pas de transaction atomique simple entre fichiers indépendants, surtout si les fichiers peuvent être déplacés. Deux écritures — révision centrale puis association locale — peuvent laisser un état partiel. Il faut un protocole de préparation/reprise, ou interdire les opérations croisées.
- **Associations, familles et règles :** les relations métier peuvent rester dans les bases de catalogue. Les familles restent divergentes; un contrat d’applicabilité basé sur la famille locale ne peut gouverner à lui seul une donnée commune. Il faut une ontologie commune ou une correspondance versionnée locale.
- **Révisions, preuves et médias :** historique et preuves sont centraux; une base locale peut garder la décision d’usage ou de publication. Les médias communs vivent dans le référentiel et les médias locaux dans le catalogue. Le cache d’enrichissement doit être indexé par identité technique et révision, pas seulement par UUID local.
- **Sauvegarde/restauration :** sauvegarde globale exige un instantané coordonné du référentiel, de chaque catalogue et des médias; sans protocole, on peut restaurer un catalogue référençant une révision absente. Sauvegarder un seul catalogue doit inclure son manifeste de dépendances et soit embarquer les révisions communes, soit déclarer une dépendance externe explicite. La restauration doit vérifier que le référentiel offre une révision compatible.
- **Portabilité et échanges :** le catalogue physique reste facile à copier, mais devient incomplet sans référentiel. Un export autonome doit donc embarquer les dépendances techniques, ce qui réduit l’avantage de bases séparées sans empêcher cette option.
- **Conflits, migration et performances :** les modifications communes se concentrent dans le référentiel; les catalogues peuvent diverger en cache. Les conflits de copie et l’indisponibilité du référentiel sont des risques. Migration très importante et exigeante en coordination; lecture simple si les références sont chargées en mémoire, mais accès multi-fichiers, cache et synchronisation augmentent les chemins d’erreur. Les performances peuvent séparer écritures locales et communes, au prix d’une cohérence plus faible.
- **API ERP :** exposition centrale directe adaptée, mais l’API doit distinguer révision centrale, état de cache par catalogue, disponibilité et droits. Il ne faut pas faire dépendre la synchronisation API d’une transaction inter-fichiers.

### C. Copies autonomes versionnées synchronisées

- **Unicité et propagation :** il n’existe pas d’unicité d’écriture, seulement une identité globale déclarative (UUID technique ou URI stable). Chaque copie est une version locale; une correction ne devient commune qu’après distribution et acceptation.
- **Cohérence et transactions :** forte autonomie hors ligne, faible cohérence instantanée. Une base est transactionnelle pour sa copie, mais la propagation à plusieurs catalogues ne l’est pas. Des manifestes de versions/parents et un mécanisme de fusion sont obligatoires.
- **Associations, familles et règles :** les liens contextuels sont faciles à garder locaux. Familles et règles d’applicabilité divergentes restent possibles, mais une valeur technique partagée ne doit pas être acceptée/rejetée selon une seule classification locale. Les profils de correspondance et décisions locales doivent être identifiés.
- **Révisions, preuves et médias :** révisions et preuves doivent former un graphe append-only commun. Les médias peuvent être adressés par contenu/hash et distribués à la demande; les droits restent attachés au média. Les décisions de validation ne se fusionnent pas comme de simples champs.
- **Sauvegarde/restauration :** sauvegarde globale correspond à l’état local plus l’outbox/inbox de synchronisation; restaurer exige de rejouer ou réconcilier ces journaux. Sauvegarder un catalogue embarque les copies/version exactes et reste autonome, avantage principal de cette option.
- **Portabilité et échanges :** excellente portabilité et échanges entre installations, y compris sans serveur. Le paquet versionné devient un format métier durable à maintenir. Un paquet seul ne prouve pas qu’une correction validée a atteint tous les utilisateurs.
- **Conflits, migration et performances :** les divergences concurrentes sont inévitables. Il faut traiter changements de marque/SKU, variantes, suppression, fusion, versions d’unités/dictionnaires, preuve concurrente et modifications incompatibles. Les règles “last write wins” sont inacceptables pour une donnée validée. Migration incrémentale paraît moins disruptive mais nécessite d’identifier et dédupliquer toutes les anciennes références; faux rapprochements seraient dangereux. Performances hors ligne bonnes; coût d’implémentation, de diagnostic et de support élevé.
- **API ERP :** possible avec un service de synchronisation ou flux de changements, mais l’API doit publier un état canonique et ses révisions; les écritures entrantes nécessitent une proposition/revue, pas une écriture directe. Une synchronisation bidirectionnelle complexifierait fortement les responsabilités.

### D. Base commune avec catalogues logiquement isolés et formats autonomes

Cette option reprend A comme persistance de l’installation et sépare explicitement trois choses : base de travail, sauvegarde globale et paquet d’échange autonome. Elle conserve une identité commune et l’intégrité transactionnelle sur le poste, sans exiger qu’un catalogue soit un fichier SQLite autonome. Un export de catalogue est une projection versionnée et autocontenue, avec références techniques exactes, associations et médias nécessaires; un import produit une installation portable et réconcilie les identités par UUID technique stable et révision. L’export peut inclure les données communes embarquées et un manifeste de compatibilité, sans créer de duplication dans la base en fonctionnement.

Le coût est celui de la migration de A, plus la définition et qualification d’un format d’archive durable (schéma, références média, droits, vérification, signatures/intégrité éventuelles, extensions et compatibilité). Il faut gérer export pendant écriture par transaction/snapshot, restauration atomique, conflits lors de réimport et dépendances optionnelles. Les formats CSV/XLSX existants restent des formats tabulaires d’échange utilisateur : ils ne deviennent pas implicitement l’archive complète. Cette dissociation est compatible avec la future API ERP, qui peut servir la base commune sans faire du format de sauvegarde son contrat HTTP.

### Évaluation transversale

| Dimension                    | A. Base SQLite commune                | B. Référentiel + SQLite locaux          | C. Copies synchronisées                 | D. Persistance commune + export autonome      |
| ---------------------------- | ------------------------------------- | --------------------------------------- | --------------------------------------- | --------------------------------------------- |
| Identité/propagation         | Unique et immédiate                   | Unique centrale, lectures dépendantes   | Identité déclarée, propagation différée | Unique et immédiate dans une installation     |
| Transactions                 | Fortes intra-base                     | Pas de transaction inter-fichiers       | Locales seulement                       | Fortes intra-base                             |
| Relations catalogue          | Locales dans le modèle                | Locales                                 | Locales                                 | Locales                                       |
| Familles/nomenclature        | Correspondance à concevoir            | Correspondance à concevoir              | Divergences à fusionner                 | Correspondance explicite requise              |
| Révisions/provenance         | Centralisées                          | Centralisées, cache à tracer            | Graphe distribué à fusionner            | Centralisées, copiées fidèlement à l’export   |
| Sauvegarde globale           | Simple                                | Coordination multi-fichiers             | État + journaux sync                    | Simple et atomique                            |
| Sauvegarde d’un catalogue    | Projection avec dépendances           | Manifeste + référentiel ou embarquement | Naturelle mais versionnée               | Archive autonome maîtrisée                    |
| Restauration                 | Réattacher ou importer projections    | Dépend du référentiel                   | Réconcilier les flux                    | Autonome puis réconcilier les identités       |
| Portabilité                  | Pas par fichier natif, oui par export | Dépendances externes fragiles           | Très bonne                              | Bonne par format indépendant                  |
| Échanges inter-installations | Imports de paquets                    | Paquets et accès au référentiel         | Synchronisation native complexe         | Paquets autonomes et imports contrôlés        |
| Conflits                     | Imports concurrents                   | État central/cache                      | Fréquents et structurels                | Imports concurrents, revue explicite          |
| Migration v15                | Grande, mais transactionnelle         | Très grande, deux stores                | Dédoublonnage + protocole sync          | Grande + archive à concevoir                  |
| Performances                 | DB plus large, requêtes directes      | Cache et multi-fichiers                 | Bon hors-ligne, coût sync               | DB plus large, export asynchrone/snapshot     |
| API ERP                      | Source canonique directe              | Source directe séparée                  | Nécessite publication/sync              | Source canonique directe, format API distinct |

## Modèle conceptuel proposé (non implémenté)

```mermaid
erDiagram
    TECHNICAL_REFERENCE ||--o{ CATALOG_MEMBERSHIP : appears_as
    CATALOG ||--o{ CATALOG_MEMBERSHIP : contains
    CATALOG ||--o{ FAMILY : classifies
    FAMILY o|--o{ FAMILY : parent_of
    CATALOG_MEMBERSHIP }o--|| FAMILY : primary_classification
    CATALOG_MEMBERSHIP }o--o{ FAMILY : secondary_classification
    TECHNICAL_REFERENCE ||--o{ TECHNICAL_VALUE : has
    TECHNICAL_PROPERTY ||--o{ TECHNICAL_VALUE : defines
    TECHNICAL_PROPERTY ||--o{ APPLICABILITY_RULE : scopes
    FAMILY o|--o{ APPLICABILITY_RULE : constrains
    CATALOG_MEMBERSHIP o|--o{ APPLICABILITY_RULE : overrides
    TECHNICAL_VALUE ||--o{ PROVENANCE : supported_by
    TECHNICAL_REFERENCE ||--o{ TECHNICAL_REVISION : revises
    TECHNICAL_REVISION ||--o{ TECHNICAL_VALUE : records
    CATALOG_MEMBERSHIP ||--o{ CONTEXT_RELATION : owns
    TECHNICAL_REFERENCE ||--o{ MEDIA_DOCUMENT : documents
    CATALOG_MEMBERSHIP ||--o{ MEDIA_DOCUMENT : presents
    TECHNICAL_REFERENCE ||--o{ EXTERNAL_IDENTIFIER : maps
    CATALOG_MEMBERSHIP ||--o{ EXTERNAL_IDENTIFIER : maps
    CONTEXT_RELATION }o--|| TECHNICAL_REFERENCE : relates_to
    CONTEXT_RELATION }o--o| TECHNICAL_REFERENCE : packaging_reference
```

Précisions de lecture : `CATALOG_MEMBERSHIP` porte code interne, statut d’usage, familles principale/secondaires, surcharge éventuelle de désignation et décisions locales. `TECHNICAL_REFERENCE` porte une identité immuable et des données fabricant, nature, caractéristiques physiques, valeurs techniques et historique. Les valeurs sont révisionnées et sourcées; une correction ne modifie pas en place une preuve historique. `CONTEXT_RELATION` porte les associations, capacités de conditionnement, compositions et quantités de simulation en contexte. `MEDIA_DOCUMENT` a une portée explicite commune ou catalogue. `EXTERNAL_IDENTIFIER` est scindé par espace de noms et portée, sans identifier une référence par simple libellé.

Le diagramme est une proposition de vocabulaire, pas un schéma relationnel validé. En particulier, la dernière relation `TECHNICAL_REFERENCE`–`TECHNICAL_PROPERTY` peut être matérialisée par des valeurs versionnées plutôt que par une relation dédiée; elle n’implique aucune table technique définitivement décidée.

## Décision architecturale postérieure à cette étude

Le mainteneur a depuis validé l’architecture **A : une base commune contenant les références techniques et plusieurs catalogues logiquement distincts**. La recommandation antérieure en faveur de D n’est donc plus l’option cible. La séparation entre persistance, sauvegarde globale et export autonome reste pertinente comme exigence de portabilité, sans réintroduire des bases de travail distinctes par catalogue.

Cette validation fixe le principe de stockage commun, mais ne valide ni un schéma physique, ni une couche d’accès, ni un moteur autre que SQLite, ni la migration. Les champs à portée commune ou contextuelle, la stratégie d’identité et les règles de migration restent à arbitrer. L’étude détaillée actualisée est dans [l’architecture cible du référentiel commun](architecture-referentiel-commun.md).

## Recommandation initiale et arbitrages

Au moment de la rédaction initiale, je recommandais d’étudier D, donc une base commune transactionnelle et un format autonome distinct. Le mainteneur a ensuite validé A. La portabilité doit être traitée par des formats distincts de la base commune, comme exposé dans le document lié ci-dessus. C reste la meilleure option pour travailler hors ligne entre installations sans référentiel commun disponible, mais ses copies et conflits ne répondent pas à la propagation commune directe. B conserve les fichiers par catalogue au prix d’une frontière transactionnelle fragile.

Cette recommandation ne constitue pas un arbitrage validé. Avant toute réalisation, il faut décider :

1. La granularité de l’identité (modèle, variante commercialisée, révision fabricant) et la gestion des références sans SKU.
2. Si une même référence commune peut être membre de catalogues aux appellations fabricant ou natures différentes, et la portée du code interne.
3. Le vocabulaire/les identifiants communs qui pilotent l’applicabilité malgré des familles différentes, et la portée des dictionnaires, unités et règles de validation.
4. Qui valide et publie une révision commune, comment une correction concurrente est arbitrée, et comment l’historique est conservé.
5. La portée de désignation, médias, documents, compatibilités documentées, valeurs indicatives, origine et douane; ces champs peuvent nécessiter une portée commune et une portée locale distinctes.
6. Si un export de catalogue embarque toutes ses révisions communes et leurs preuves/médias (recommandé pour autonomie) ou autorise des dépendances externes.
7. La politique de retrait d’une appartenance, d’archivage commun et de suppression définitive lorsqu’une appartenance ou relation existe.
8. Les garanties d’intégrité et d’authenticité des paquets importés, les conflits de réimport et la compatibilité des versions d’archive.

## Qualification et limites restantes

Le test de taxonomie est automatisé sur un catalogue jetable et fournisseurs simulés. Il vérifie héritage, exception, absence d’applicabilité pour Audio parent/consoles/éclairage/structures/conditionnements, conservation de l’impédance, du texte d’entrée et de la provenance. Aucune taxonomie n’est appliquée aux catalogues réels.

Depuis l’addendum de recette, l’extraction individuelle reconnaît les libellés de poids net et de dimensions dans les résultats découverts. Les propositions physiques sont présentées dans leur propre carte, avec valeur actuelle, extrait et source; elles alimentent les champs physiques du brouillon et une décision reliée à la révision enregistrée. Les dimensions composites sont converties seulement lorsque l’ordre L × H × P / W × H × D est explicite. Les représentations métriques et impériales sont comparées avec une tolérance d’arrondi; un désaccord bloque l’acceptation directe et exige une correction motivée ou le refus/report. Les formes sans ordre/unité déterminé restent signalées comme non résolues. Le cache d’extraction a été versionné pour ne pas rejouer les anciennes propositions sous forme dynamique. Ces corrections sont qualifiées par fixtures et un parcours Electron simulé, mais restent soumises à la nouvelle recette manuelle.

Les imports CSV/XLSX ont des colonnes fixes pour `net_kg` et `impedance_ohm`, mais n’échangent pas les trois dimensions physiques; leurs formats restent inchangés dans ce chantier. Les fiches PDF FR/EN rendent les caractéristiques dynamiques et le poids net; les dimensions sont dans la section technique, en mm (cm pour un conditionnement). L’adaptateur ODS et le mapping commun restent planifiés.

La migration 15→16 n’ajoute ni ne déplace de colonne : elle retire la seule règle globale erronée d’impédance. La recette manuelle finale du mainteneur a validé 18 contrôles sur 18. La qualification automatisée finale a rapporté 159 tests métier, onze parcours Electron et cinq groupes de recette isolée réussis, avec compilation de production. Les sessions indépendantes précédentes ont d’abord été bloquées par l’isolation/pilotage, sans anomalie applicative établie, puis ont fourni un résultat favorable avec réserves; l’infrastructure commune a depuis rendu les parcours reproductibles. Les preuves et limites sont décrites dans [le protocole de recette](protocole-recette.md). Aucun référentiel partagé ni API n’est implémenté. La version reste 0.10.0, le schéma 16; 0.11.0 n’est pas clôturé. La qualification du bundle macOS reste distincte et non acquise. Les coûts d’API n’ont pas été mesurés dans ce chantier.
