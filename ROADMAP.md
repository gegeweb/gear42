# Trajectoire proposée

- 0.1.0 — Electron, React, TypeScript, SQLite, migrations, catalogues indépendants, FR/EN, navigation trois volets, thème sombre, menu natif, À propos et démonstration.
- 0.2 — Articles, familles, recherche, consultation, édition, historique et définition du format rédactionnel avec références de propriétés.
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

Première fiche à onglets disponible en développement. Les essais automatisés couvrent la migration du schéma 1, le passage lecture/édition, les changements d’onglet, l’annulation et l’enregistrement. Restent notamment la gestion des articles et des familles, la recherche et l’historique.

Les six onglets sont disponibles dans des fenêtres article indépendantes. Les six maquettes et les fenêtres indépendantes sont validées. La [revue de la fiche](docs/revue-0.2.md) détaille les limites constatées et les priorités proposées avant livraison. La démonstration des révisions techniques reste en mémoire. Les règles métier complètes et leur persistance restent à développer.
