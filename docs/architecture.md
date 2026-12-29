# Gear42 0.1.0 · Proposition technique

## Frontières et cycle de vie

Vite compile React pour une page locale. Le processus principal Electron possède les fenêtres, les menus et le répertoire utilisateur. Une passerelle preload isolée expose des opérations nommées, sans accès générique à IPC, Node ou SQL. Le processus principal vérifie la fenêtre émettrice et les arguments. Le rendu reçoit des instantanés sérialisables. Il conserve la sélection par UUID et une copie de travail temporaire pour la modale.

Un service TypeScript orchestre la sélection du catalogue, les préférences et la modification des données de démonstration. Un contrat de dépôt exprime les opérations métier. Seul l’adaptateur connaît les requêtes paramétrées, transactions et migrations. SQLite embarqué via node:sqlite évite une compilation native séparée. Les accès synchrones conviennent aux petits jeux de démonstration. Déporter les imports et calculs longs dans un processus de travail avant les traitements en masse. SQL Server et MariaDB auraient chacun leur propre schéma physique et les mêmes tests de contrat. Une source de synchronisation alimentera la simulation d’import sans remplacer le dépôt actif.

## Schéma physique initial

Sous userData/catalogs, chaque dossier UUID contient catalog.sqlite et media/. Aucun nom saisi ne sert de chemin. Les noms d’affichage peuvent se répéter. Un seul catalogue ouvert par fenêtre. À la réouverture, choisir le catalogue dans la liste. Une nouvelle base reçoit les exemples une seule fois.

| Table | Colonnes et contraintes |
|---|---|
| catalog | singleton entier PK égal à 1, name texte obligatoire, locale fr/en, theme dark/light/system |
| family | id UUID texte PK, parent_id FK nullable vers family, fr et en obligatoires |
| article | id UUID texte PK, code texte unique non vide, name texte non vide, family_id FK obligatoire vers family |

Activer les clés étrangères à chaque ouverture. Utiliser PRAGMA user_version, 0 pour une base vierge, 1 pour ce schéma. Appliquer le DDL, les exemples et le changement de version dans une transaction avec annulation sur erreur. Refuser les versions futures. Avant toute migration destructive, sauvegarder la base fermée et vérifier la restauration. Le prototype ne permet de changer que le nom de la référence. L’arbre et les codes restent fixes.

## Évolution relationnelle proposée, hors migration 1

Les entités portent des UUID. Les tables de liaison ont une clé composée des références indiquées sauf répétitions ordonnées. Les suppressions de références utilisées sont bloquées. Vérifier les cycles par parcours des ancêtres dans la transaction d’écriture.

- **Identité** — Ajouter article.internal_ref unique, brand_id facultatif vers brand, sku, états interne et commercial, archived_at et notes privées. Index unique partiel sur (brand_id, sku) hors exceptions motivées. code_history(article_id, changed_at, old_code, new_code), external_ref(article_id, source, value), article_family(article_id, family_id) pour les classements secondaires et collection_article(collection_id, article_id). Garder family_id comme unique source d’héritage.
- **Dictionnaire** — property(id, kind, group_id, unit_id), property_label(property_id, locale, label), unit(id, dimension, scale, offset), choice_list et choice. family_rule(family_id, property_id) et article_rule(article_id, property_id) portent exigence, exclusion, ordre et KPI. Résoudre chaque champ non nul de la racine à l’article. Une exclusion masque sans effacer. value(id, article_id, property_id, parent_value_id, position, unit_id) référence son composé et possède une charge typée exclusive (texte, nombre, booléen, choix ou bornes). Absence de ligne pour une valeur inconnue. Séparer validation, complétude, provenance et verrouillage.
- **Liens** — relation(id, source_id, target_id, kind, capacity, alternative_group_id) relie deux articles distincts. Unicité du triplet orienté, ordre canonique des UUID pour les deux types symétriques, index unique partiel sur source_id pour VARIANT_OF. Refuser les cycles de composition et de variantes. Capacité entière strictement positive si renseignée. configuration(id, package_id, measured_kg, calculated_kg) et content(configuration_id, relation_id, quantity) décrivent les chargements mixtes. Vérifier la concordance du colis et les quantités positives. Dimensions en mm, masses en kg, priorité au mesuré. L’ordre des cotes du FLY reste ouvert.
- **Ressources** — asset(id, mode, location, rights, credit, locale), asset_version(id, asset_id, digest, location) et article_asset(article_id, asset_id, role). Indexer les empreintes, préserver les originaux. import_batch et change_event relient sources, valeurs avant/après et révisions. Comparer la révision avant restauration. Les publications projettent une liste explicite de champs publics, indépendante du thème.

## Recette

Créer deux catalogues sur disque, renommer un exemple, changer langue et thème, rouvrir les deux et comparer. Vérifier le refus des données invalides et des schémas futurs. En interface, contrôler les volets, le double-clic, l’abandon d’une saisie et À propos dans les deux langues. Les rubriques sans contenu restent absentes en lecture. Les onglets métier complets relèvent des jalons suivants.
