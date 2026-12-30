# Gear42 0.2.0 · Modèle relationnel du catalogue

La feuille de route et les maquettes sont validées. Le [point de départ](revue-0.2.md) est le commit local `960ab87`. Le modèle physique est validé. Electron utilise le schéma 3 en 0.2.0. Le [DDL de référence](sql/catalog-v3.sql) décrit une base vide cible de version 3. Il ne constitue pas un script de mise à niveau.

## Six arbitrages validés

1. Référence interne numérique à partir de 1, affichée sur six chiffres minimum.
2. Masque initial `{ref}`, modifiable au niveau du catalogue.
3. Unicité stricte des codes et recherche souple. Normalisation NFC, espaces périphériques retirés, casse, accents, ponctuation et zéros conservés.
4. Français comme langue de référence initiale des catalogues existants, indépendamment de la langue d’interface.
5. Mots-clés « Générique » et « Fabrication interne » internes par défaut, visibilité modifiable.
6. Reprise des articles du schéma 2 en brouillon, sans validation présumée.

Les douze principes du [socle](socle-0.2.md) sont validés. Les douze principes relatifs aux [références, symboles et mots-clés](referentiels-0.2.md) sont validés. Les douze principes de [stockage de Présentation](presentation-0.2.md) sont validés. Les douze principes d’[historisation, de concurrence et de restauration](historisation-0.2.md) sont validés. Les douze derniers principes de [mesure, recherche et migration](migration-0.2.md) sont validés.

## 1. Frontières et conventions

Un dossier et une base par catalogue. Le catalogue est identifié par son UUID de dossier et possède une seule ligne de paramètres. Dans un futur moteur mutualisé, les clés et contraintes uniques seront isolées par catalogue ou schéma. Les identifiants métier ne servent jamais de clés étrangères entre articles. Les services génèrent les UUID sans préfixe, valident les règles métier, les langues et les documents. Le rendu ne manipule ni fichiers ni SQL.

Le DDL expose les colonnes, clés, contraintes, index et relations de 25 tables. Les UUID sont représentés en TEXT, les booléens par 0 ou 1 et les dates par des chaînes UTC ISO 8601 de précision constante. Une valeur inconnue reste NULL. Les codes, SKU et contenus de symboles restent textuels. Les mesures REAL reprennent les deux grandeurs existantes sans arrondi de migration. La précision d’affichage appartient au dictionnaire ultérieur.

## 2. Relations principales

```mermaid
erDiagram
  family o|--o{ family : parent
  family ||--o{ article : principale
  family ||--o{ secondary_family : classement
  article ||--o{ secondary_family : classe
  brand o|--o{ article : marque
  article ||--|{ article_code : reserve
  article ||--|{ article_revision : trace
  article_revision ||--o| code_history : changement
  article ||--o{ manufacturer_ref : SKU
  article ||--o{ external_ref : reference
  external_source ||--o{ external_ref : emet
  article ||--o{ article_symbol : identifie
  article ||--o{ article_keyword : qualifie
  keyword ||--o{ article_keyword : associe
  article ||--o{ name_translation : traduit
  article ||--o{ description : decrit
  description ||--o{ description_translation : traduit
  article ||--o| internal_note : commente
  article ||--o{ article_usage : ordonne
  usage_entry ||--o{ article_usage : utilise
  article ||--o| article_measure : mesure
  article ||--o{ search_term : indexe
```

| Ensemble | Tables et responsabilités |
| --- | --- |
| Catalogue et classement | `catalog` porte la langue d’interface, le thème, la langue de référence, la séquence et le masque. `brand`, `family`, `family_label` et `secondary_family` séparent les référentiels du classement. |
| Identité | `article` porte la désignation de référence, le modèle, la nature, les motifs de dispense, les statuts, l’archivage, la famille principale et la révision courante. `name_translation` contient les traductions facultatives. |
| Codes et journal | `article_code` réserve tous les codes. `code_history` consigne les attributions. `article_revision` rassemble les événements métier. La vue `article_directory` restitue le code courant. |
| Références | `manufacturer_ref` garde les périodes et la marque de chaque SKU. `external_source` et `external_ref` couvrent aussi les fournisseurs. `article_symbol` conserve le contenu exact des étiquettes. |
| Mots-clés | `keyword`, `keyword_label`, `article_keyword` séparent visibilité, traduction et affectation. |
| Présentation | `description`, `description_translation`, `internal_note`, `usage_entry`, `usage_translation` et `article_usage` séparent textes publics, note interne, traductions et liste ordonnée. |
| Mesures et recherche | `article_measure` conserve les données physiques de base. `search_term` est une projection reconstruisible. |

## 3. Identifiants et classement

Trois identifiants ont des durées de vie différentes. L’UUID et la référence interne restent immuables. Le numéro est réservé par incrément de next_ref dans la transaction de création. L’affichage sur six chiffres minimum ne tronque pas les nombres supérieurs. La duplication réserve ses propres identifiants, démarre en brouillon et ne copie pas l’historique ni les validations. L’archivage ne libère rien.

Le masque par défaut est `{ref}` pour fonctionner dès le premier article sans marque. Les variables de famille, marque et modèle requièrent un comportement explicite en cas de donnée absente. La génération n’est sollicitée qu’à la création et sur demande. Pour les clés de comparaison, retirer les espaces périphériques, normaliser en Unicode NFC, conserver casse, ponctuation et zéros, puis comparer en binaire. Distinguer cette réservation stricte de la recherche souple. Toute collision héritée doit être présentée avant migration.

L’article désigne exactement une entrée de son registre par la paire (id, code_key). La clé étrangère différée permet d’insérer la fiche avant sa réservation dans la même transaction. Pour un renommage, réserver la nouvelle clé ou retrouver celle du même propriétaire, changer le pointeur et écrire l’événement. Les anciennes lignes restent réservées, y compris si un article reprend un de ses propres alias. Interdire les écritures par remplacement destructif. Sur un moteur sans clés différées, l’adaptateur pourra séparer la table d’identité de la fiche courante.

La racine de famille a un parent NULL. Aucun cycle. La famille principale est obligatoire dans le modèle actuel. Le service refuse de l’ajouter en secondaire. Les secondaires n’apportent aucune propriété. Réaffecter explicitement les articles et descendants avant suppression d’une famille utilisée.

## 4. Identification, validation et mesures

- Marque et SKU principal sont contrôlés au passage à Validé, chacun avec motif indépendant. NULL sans motif signifie inconnu. Vérifier les motifs Générique et Fabrication interne contre les mots-clés. Initialiser ces deux entrées FR/EN sans liaison implicite. Visibilité initiale interne et modifiable.
- Un seul SKU principal actif. Clôturer les références actives avant changement de marque, préserver les anciennes et indexer toutes les périodes. Le service contrôle la marque courante et les exceptions motivées de doublon, y compris face aux lignes déjà exemptées. Les références fournisseurs gardent leurs propres sources et statuts.
- Codes-barres et QR existants ou générés conservent leur texte. Par défaut, enregistrer la représentation de la référence interne au moment de la génération. Un changement de masque ne remplace aucune étiquette.
- La nature est indépendante de la famille. Conserver les mesures d’une ancienne nature mais les exclure des calculs et sorties d’un immatériel. À la validation physique, exiger largeur, hauteur, profondeur de transport et poids, avec tare pour une caisse et exception motivée pour un ensemble réparti. La validation métier reste séparée de la sauvegarde d’un brouillon.
- Limiter le socle proposé aux dimensions par défaut, au poids et à l’impédance héritée. Reporter le dictionnaire à la 0.3 et les profils multiples, pays, classements douaniers, valeurs financières, associations et calculs à la 0.4. Les pièces et fichiers réels relèvent de la 0.5. Ne pas les déduire des exemples.

## 5. Rédaction et traduction

La langue de référence est distincte de celle de l’interface. La désignation reste obligatoire dans article.name. Même principe pour le texte source de chaque description et usage. Une ligne de traduction ne peut reprendre la langue source. Résoudre chaque contenu indépendamment. Changer la langue de référence nécessiterait une opération dédiée avec contrôle de complétude, hors du simple changement FR/EN.

Description courte en texte, description détaillée et note interne en JSON suivant le [contrat v1](../desktop/presentation.ts). Valider structure, types et références côté service avant écriture. SQLite contrôle la syntaxe JSON et l’enveloppe v1. Le service valide les nœuds internes. N’enregistrer ni HTML d’éditeur, ni résultat de résolution d’un champ. La note interne ne rejoint pas la projection publique.

À chaque modification réelle du contenu source, incrémenter sa révision propre. Laisser intactes les traductions. Absence de ligne signifie « Absente », révision différente « À actualiser », sinon confirmed distingue « À jour » et « En cours ». Ne pas réinitialiser une révision en effaçant puis recréant un texte. Si le texte source possède encore des traductions, exiger une décision explicite et conserver l’historique avant suppression.

Un usage commun a un propriétaire NULL. Un usage local appartient à une seule fiche. Pour réordonner la liste, réinsérer ses liaisons dans une transaction. Comparer les UUID ordonnés avant et après. Une modification publique partagée retrouve tous les articles affectés et produit une révision par fiche dans le même lot.

## 6. Écriture atomique et fenêtres indépendantes

1. Recevoir catalogue, UUID, révision observée à l’ouverture du brouillon et changements explicites. Résoudre la connexion à partir de la fenêtre enregistrée. Exclure les champs inchangés et les simulations.
2. Ouvrir une transaction courte avec BEGIN IMMEDIATE. Relire la fiche, ses référentiels utiles et les contraintes. Comparer les révisions pour chaque fiche affectée. Ne jamais garder un verrou pendant la saisie.
3. Déterminer le statut final selon la [grille validée](identification.md). Une modification significative d’une fiche validée impose pending_review, sans effacer last_validated_at. Un commentaire interne ou un archivage seul conserve le statut. Aucune validation implicite.
4. Mettre à jour avec la condition `WHERE id = ? AND revision = ?` et incrémenter la révision. Si aucune ligne n’est touchée, annuler, conserver le brouillon et présenter les changements concurrents. Deux articles indépendants peuvent être enregistrés successivement.
5. Écrire dans la même transaction relations, codes, traductions, termes de recherche et journal. La clé différée impose une révision correspondante portant le même statut à la confirmation. Le service impose la progression, la complétude du journal et la création de code_history en cas de changement. Aucun événement pour un simple aperçu.
6. Après COMMIT seulement, diffuser l’état aux autres fenêtres. Une erreur entraîne ROLLBACK sans perte du brouillon. Une restauration produit une nouvelle révision.

Le journal conserve auteur, origine, date, motif, statut final et modifications avant/après en JSON versionné. Ajouter à la création ou migration un état initial complet des champs durables. Un change_id commun regroupe les fiches touchées par une seule opération. La consultation historique respecte les restrictions des données internes.

## 7. Recherche

La [recherche SQLite](../desktop/search-sqlite.ts) combine les clés strictes, les intervalles de préfixes sur `term_lookup` et la lecture exacte sur `symbol_lookup`. L’indexation et les requêtes partagent la [normalisation](../desktop/search.ts). Chaque UUID apparaît une fois, avec son code courant. Les commentaires et notes internes sont exclus. La reconstruction transactionnelle compare la projection attendue et les termes réécrits dans les deux sens. Les [tests ciblés](../tests/search.cjs) couvrent aussi le classement et le cumul des filtres. Voir le [parcours utilisateur](../README.md#recherche-et-filtres-du-catalogue).

## 8. Migration depuis le schéma 2

1. Suspendre les écritures, fermer les connexions concernées et vérifier une sauvegarde restaurable. Pour une base 1, appliquer d’abord la migration existante vers 2. Refuser les versions futures.
2. Contrôler familles, cycles, désignations, codes et doublons normalisés. Préparer une base de travail isolée. Maintenir l’original intact jusqu’à validation de la copie.
3. Reprendre le nom, le thème et la langue d’interface. Retenir le français comme langue de référence pour les anciennes bases où les saisies persistées sont françaises. Migrer les libellés fr et en des familles sans modifier leurs UUID.
4. Garder les UUID, familles et codes exacts. Proposer l’ordre binaire (code, id) pour attribuer 1 à N puis fixer next_ref à N+1. Les numéros 000289 et 000290 affichés dans les maquettes sont fictifs. Si des étiquettes réelles les utilisent déjà, arrêter la reprise avant attribution et définir la correspondance.
5. Conserver name intégralement, sans déduire marque ou modèle. Appliquer draft et utiliser unknown pour le statut fabricant, absent du schéma 2. La nature n’étant pas stockée, faire confirmer sa reprise avant validation, avec équipement comme proposition initiale à examiner. Conserver les valeurs NULL et zéro distinctes. Ne jamais réimporter les données de session comme certitudes.
6. Convertir chaque description non vide en paragraphes texte v1 sans interpréter de balisage. Les propriétés déjà remplacées par leur valeur, les anciens alias fictifs et les traductions perdues ne sont pas reconstructibles. Copier net_kg et impedance dans article_measure.
7. Amorcer la première révision avec origine migration, enregistrer les réservations et construire les index. Contrôler les effectifs, UUID, valeurs et correspondances. Exiger foreign_key_check vide et integrity_check égal à ok. Attribuer user_version 3 en fin de transaction, rouvrir et vérifier avant bascule. En cas d’échec, conserver le catalogue initial.

## 9. Vérifications et prochaine étape

Exécuter `npm test` pour les contrôles du schéma, de la [migration](migration-0.2.md) et de la persistance. La recette générale reste prévue à l’étape 8.
