# Gear42 — Don't PIMic!

Le référentiel libre du matériel technique · Gérald Niel · GeGeWeb.42

<picture>
  <img alt="Gear42" src="resources/branding/gear42.svg" width="360">
</picture>

Gear42 est un logiciel libre de gestion de catalogues de références techniques pour les métiers du spectacle, y compris le backline. Le projet est indépendant et en développement actif. La version applicative du dépôt est **0.10.0**; ce numéro ne désigne pas un paquet prêt à installer sur un poste utilisateur.

Une référence n’est pas un exemplaire physique et ne porte aucune quantité intrinsèque. Gear42 ne gère ni stock ni parc. Les capacités de conditionnement, compositions et simulations logistiques restent des données contextuelles. L’enrichissement assisté et les documents techniques sont au cœur du produit. Le mainteneur a validé comme cible un référentiel commun contenant plusieurs catalogues; cette architecture n’est pas encore implémentée et les catalogues actuels restent autonomes. L’interopérabilité ERP reste une orientation future.

## Fonctionnalités disponibles

- Catalogues SQLite locaux, fiches d’articles, familles, marques, dictionnaires techniques et historique des modifications.
- Recherche, filtres, références et SKU, traductions françaises et anglaises, présentations et images avec provenance.
- Import et export CSV/XLSX, sauvegarde et restauration contrôlées. ODS est requis pour la V1, mais pas encore pris en charge; XLS binaire est exclu.
- Vérification de compatibilité, ensembles, besoins, calculs logistiques et génération de fiches PDF.
- Enrichissement assisté optionnel avec revue humaine. Les fournisseurs externes ne sont sollicités qu’à la demande de l’utilisateur, avec ses propres identifiants.

Les exemples et données de démonstration sont fictifs. Les catalogues et médias créés par l’utilisateur restent dans les emplacements locaux de l’application; ils ne sont pas fournis dans le dépôt.

## État et plateformes

Le jalon 0.10.0 a clôturé la qualification automatisée documentée dans [la feuille de qualification](docs/feuille-0.10.md). Le workflow a réussi ses six jobs sur macOS 26 ARM64, Windows Server 2025 x64 et Ubuntu 24.04 x64, avec onze parcours Electron sur chaque runner. Une recette locale est également documentée sur macOS 27.3 ARM64.

Ces résultats qualifient les versions, architectures, runners et parcours effectivement testés. Ils ne constituent pas une promesse de compatibilité pour d’autres versions d’OS, distributions Linux, architectures ou configurations. Le coffre système, les installations sur postes utilisateurs et les intégrations natives restent à valider manuellement. Une procédure expérimentale peut produire un bundle macOS ARM64 local pour la recette; aucun installateur, signature Developer ID, notarisation ou mécanisme de mise à jour n’est fourni.

## Lancer depuis les sources

Pré requis : Node.js 24.24.0 et npm 11.6.2. Le fichier `.node-version`
sélectionne Node.js avec fnm dans Zsh; `package.json` épingle aussi les
versions exactes de Node.js et npm. Depuis une copie du dépôt, avec accès au
registre npm :

```sh
npm ci
node -e "require('electron')"
npm start
```

Après une installation propre, la résolution initiale du module Electron télécharge sa distribution si elle manque. `npm ci` installe le paquet npm, mais ce paquet ne déclare pas de script lifecycle pour télécharger le binaire. `npm start` compile puis lance Electron depuis la copie du dépôt. Les catalogues sont conservés dans le répertoire `userData` d’Electron. Créez un catalogue de démonstration pour essayer l’application; n’utilisez pas de données réelles dans les tests ou rapports publics.

Sur macOS ARM64, `npm run package:macos` compile et produit un bundle local
`release/local/Gear42-darwin-arm64/Gear42.app` non signé par Gear42. Il se
lance depuis le Finder sans Node.js installé séparément. Ses données sont
isolées dans `~/Library/Application Support/Gear42/Packaged/`; aucun catalogue
ni identifiant de l’application de développement n’est transféré. Cette
procédure expérimentale et ses limites sont décrites dans
[la recette de packaging locale](docs/packaging-macos-local.md).

## Tests et qualification

```sh
npm test
npm run build
npm run test:ui:all
npm run recette
npm run recette:auto
```

`test:ui:all` compile une fois puis exécute le parcours Electron général et dix parcours spécialisés. `recette` ouvre une session interactive isolée et conservée; `recette:auto` lance les groupes Playwright ciblés et produit un rapport. Les options, limites et règles de protection sont décrites dans [le protocole de recette](docs/protocole-recette.md). Chaque commande `npm run test:ui:<parcours>` reste autonome et compile avant son scénario. Sous Linux sans session graphique, lancer `xvfb-run -a npm run test:ui:all`. Les niveaux de CI, le déclenchement de qualification et les protections attendues sont décrits dans [docs/qualification-publique.md](docs/qualification-publique.md); la matrice 0.10.0 d’origine reste dans [docs/feuille-0.10.md](docs/feuille-0.10.md). Les tests CI n’équivalent pas à une validation manuelle sur un poste utilisateur.

La recette finale du modèle article a été validée par le mainteneur (18/18). La dernière session locale isolée a réussi 159 tests métier, onze parcours Electron, cinq groupes `recette:auto` et la compilation. Ces résultats ne qualifient pas un bundle macOS; les limites d’isolation natives et documentaires sont détaillées dans le protocole.

## Objectifs et feuille de route

Gear42 vise à structurer des références techniques, leurs preuves, relations et présentations, puis à produire des documents utiles à la préparation de matériel. Les décisions de portée, travaux terminés et suites envisagées figurent dans [ROADMAP.md](ROADMAP.md). La version actuelle utilise le schéma SQLite 16. L’architecture cible et ses limites sont détaillées dans [le dossier du référentiel commun](docs/architecture-referentiel-commun.md). SQLite est le seul moteur implémenté et qualifié aujourd’hui.

La [trajectoire V1](ROADMAP.md#trajectoire-v1) prévoit SQLite local par défaut et PostgreSQL comme premier moteur serveur, avec gestion des documents partagés, sauvegardes portables et transferts dans les deux sens. Le jalon **0.11.0 reste ouvert**. Son périmètre validé se limite à [l’abstraction de la persistance et à la qualification des contrats SQLite](docs/chantier-persistance-sqlite.md), à schéma 16 inchangé. Le référentiel commun est prévu au jalon suivant.

### Développement assisté par intelligence artificielle

Gear42 est développé avec l'assistance d'outils d'intelligence artificielle, utilisés pour la conception, la programmation, les tests, la documentation et la création graphique.

Les orientations du projet, les choix fonctionnels, architecturaux et graphiques ainsi que les décisions de publication restent sous la responsabilité humaine du mainteneur.

## Licences

- Code source original : [GPL-3.0-or-later](LICENSE). Cette licence ne s’étend pas automatiquement aux autres éléments ci-dessous.
- Documentation originale de Gear42 : [CC BY-SA 4.0](LICENSE-DOCS), dans le périmètre décrit par ce fichier. Les extraits et contenus tiers gardent leur licence et attribution propres.
- Identité graphique SVG dans `resources/branding/` : conditions spécifiques dans [resources/branding/LICENSE.md](resources/branding/LICENSE.md). `gear42-icon.png` est dérivé de sa source SVG pour les icônes Electron; les anciens PNG restent utilisés comme fixtures de tests.
- La variante vintage a été retirée de l’arborescence courante, mais reste dans des commits et tags historiques; les conditions graphiques actuelles ne la couvrent pas. Voir [l’audit de publication](docs/audit-publication.md).
- Dépendances et ressources tierces : leurs licences respectives; consulter [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) et [NOTICE.md](NOTICE.md). Les exemples de code et données ne reçoivent pas automatiquement la licence documentaire.

## Contribuer

Les contributions sont les bienvenues selon [CONTRIBUTING.md](CONTRIBUTING.md). Consultez [SECURITY.md](SECURITY.md) pour le signalement privé de vulnérabilités. Si la fonction de signalement privé GitHub n’est pas activée, ne publiez pas de détails exploitables dans une issue publique; demandez d’abord aux responsables un canal privé par les moyens disponibles sur le dépôt.
