# Trajectoire proposée

- 0.1.0 — Electron, React, TypeScript, SQLite, migrations, catalogues indépendants, FR/EN, navigation trois volets, thème sombre, menu natif, À propos et démonstration.
- 0.2.0 — Articles, familles, recherche, consultation, édition, historique et définition du format rédactionnel avec références de propriétés.
- 0.3 — Dictionnaire, unités, héritage, KPI champs dynamiques, blocs conditionnels et contrôle des valeurs manquantes.
- 0.4 — Associations et calculateur logistique.
- 0.5 — Médias et documents.
- 0.6 — Imports.
- 0.7 — Publications PDF et collections, modes multilingues standard et strict, contrôle préalable des champs dynamiques pour les sorties publiques.
- 0.8 — Enrichissement.
- 0.9 puis 1.0 — Stabilisation et distribution multiplateforme.

## Vérification du premier jalon

Créer deux catalogues locaux, modifier une donnée de démonstration dans le premier et vérifier son isolation et sa persistance après réouverture. Tester le changement FR/EN et les thèmes, la navigation et la signature dans À propos. Documenter les commandes de démarrage et les tests réellement exécutés.

## Avancement de la 0.2

Les six onglets sont disponibles dans des fenêtres article indépendantes. La [revue de la fiche](docs/revue-0.2.md) conserve les constats de la phase de maquette. Les limites des simulations encore en mémoire sont décrites dans le [README](README.md).

## Finalisation de la 0.2.0 · Ordre validé

Le commit local `960ab87` conserve les six maquettes validées. Le [modèle SQLite](docs/modele-0.2.md) et la [revue finale du schéma 3](docs/migration-0.2.md) sont validés.

1. ✅ Finaliser le modèle relationnel.
2. ✅ Migrer les catalogues et rendre l’identification persistante.
3. ✅ Gérer les référentiels, familles, marques et codes.
4. ✅ Conserver la présentation structurée et ses traductions.
5. ✅ Appliquer les validations et historiser les changements.
6. ✅ Gérer les articles depuis la fenêtre principale.
7. ✅ Compléter la recherche et les filtres.
8. ✅ Exécuter la recette générale et les tests de non-régression.
9. ✅ Finaliser la version 0.2.0 et son commit local.

## Recette de la 0.2.0-dev.0 · Étape 8

Sur macOS 27.3.1 arm64 avec Node 24.24.0, npm 11.6.2 et Electron 41.10.7, la compilation et les 51 tests de `npm test` ont réussi, sans échec ni test ignoré. Les trois [parcours Electron](README.md#vérifications-sur-macos-arm64) ont réussi sur profils temporaires après correction du sélecteur de thème dans le test général.

- **Fiche** — Un verrou SQLite maintenu pendant les tentatives de sauvegarde laisse les révisions inchangées. Le brouillon reste disponible et s’enregistre après libération. Le redémarrage, la restauration sélective et le rapprochement multifenêtre ont également été vérifiés.
- **Catalogue et recherche** — Création, duplication, changement de famille visible dans les deux branches, archivage groupé, désarchivage, filtres, lecture exacte d’un QR et reconstruction de l’index.
- **Compatibilité** — Essai complémentaire sur des copies de catalogues fictifs créés par les adaptateurs des commits locaux `8eee3ea` et `960ab87`. Les schémas 1 et 2 migrent vers 3 avec conservation des identifiants, affectations et valeurs. Sauvegardes identiques aux bases d’origine, contrôles SQLite conformes et seconde ouverture sans nouvelle migration.

Aucun blocage observé sur ce périmètre. Aucun catalogue utilisateur utilisé.
