# Gear42 0.10.0 · Qualification multiplateforme

## Périmètre

Qualifier le socle Electron, Node.js, React et SQLite sur macOS, Windows et Linux, mesurer les parcours disponibles et préparer une recette reproductible. Une compilation croisée ou réussie en CI prouve la compilation sur l’agent concerné, pas le fonctionnement interactif de l’application sur un poste utilisateur.

Le jalon couvre les chemins utilisateur et temporaires, migrations, stockage des identifiants, CSV/XLSX et PDF, dépendances et architectures, installation des dépendances, lancement local, distribution disponible et intégration continue. Il ne crée pas de paquet installable : le dépôt ne contient pas de configuration de packaging/distribution. L’ajout d’un distributeur signé nécessiterait des décisions de format, signature et publication hors de cette recette locale.

## Qualification statique

- Le processus principal et l’interface sont TypeScript/React/Vite. Les chemins persistants partent de `app.getPath("userData")`; les tests utilisent `os.tmpdir()` et des chemins construits avec `node:path`.
- La persistance utilise `node:sqlite` et `DatabaseSync`, intégré au runtime Node/Electron. Il n’y a pas de binding SQLite téléchargé ni de compilation native tierce. Les migrations sont versionnées jusqu’au schéma 15 et les tests métier couvrent leur historique.
- Les identifiants passent par `safeStorage` Electron. L’enregistrement est refusé si le chiffrement asynchrone n’est pas disponible; Linux refuse explicitement le backend `basic_text`. Le trousseau et son déverrouillage doivent être essayés sur une session graphique de chaque distribution Linux visée.
- CSV est lu/écrit par les services applicatifs et XLSX par `@office-kit/xlsx`; PDF est généré par le code applicatif et PDF.js sert à lire les documents source. Ces dépendances sont JavaScript, sans paquet binaire de plateforme ajouté par Gear42.
- Electron installe une distribution correspondant au système et à l’architecture de l’agent. La compatibilité ARM et x64 de chaque OS dépend de la distribution Electron publiée et doit être confirmée par les jobs d’architecture ou une machine correspondante.
- `scripts/start-electron.cjs` reste le chemin de lancement local. Il transmet explicitement la racine du projet au CLI Electron. Sa copie persistante sous `~/Library/Application Support` ne s’applique qu’à macOS; Windows et Linux utilisent la distribution npm installée dans `node_modules`.
- Le dépôt ne définit actuellement aucun assembleur de paquets, artefact installable, signature ni mise à jour automatique. `npm run build` produit les fichiers compilés pour le lancement local.

**Constat Electron macOS.** Le ZIP Electron 45.8.3 ARM64 local correspond au SHA-256 publié dans `node_modules/electron/checksums.json` (`84f1ec67f762bcdefc201c230cbbf289259e9e095ff7327094f6a3c9776a9cb2`). La source et l’ancien runtime v4 avaient les mêmes fichiers (274 entrées hors marqueur); leurs différences portaient seulement sur les liens internes réécrits comme prévu. Le ZIP Electron npm ne contient pas de répertoire `_CodeSignature/CodeResources`; son binaire principal est signé ad hoc. Le diagnostic `codesign --verify --deep --strict` sur cette distribution de développement ne permet donc pas d’inférer une copie incomplète et aucun contournement ni re-signing n’est appliqué.

Le crash rapporté était reproductible dans le lancement sandboxé et son rapport montre `HIServices` → `_RegisterApplication` → `GetCurrentProcess` → `NSApplication init` → `ElectronMain`, avec `SIGABRT`, avant le JavaScript Gear42. L’exécution autorisée hors sandbox a fait réussir `npm start`; les onze parcours UI ont réussi dans ce contexte. Le blocage provenait de l’accès à Launch Services depuis le processus sandboxé, et non du répertoire runtime. La même pile est décrite dans [Electron issue 52815](https://github.com/electron/electron/issues/52815) et le contexte [Codex issue 30043](https://codexissues.com/issue/30043/macos-gui-apps-launched-from-codex-sandbox-abort-at-registerapplication).

L’ancien préparateur ne détectait que son marqueur v4, le binaire principal et le fichier de version. Il pouvait donc réutiliser une copie amputée d’une autre ressource. Le marqueur v5 conserve une empreinte SHA-256, les types, modes, tailles et cibles canoniques de tous les fichiers. La copie neuve est assemblée dans un répertoire temporaire, comparée à la source, puis renommée après validation; une copie altérée est remplacée. Une copie précédente est gardée comme runtime `.previous-*` pour préserver un éventuel processus qui l’utilise encore. Le test supprime `icudtl.dat` du runtime factice et vérifie sa réparation.

## Recette reproductible

Pré-requis : Node 24, npm 11, accès aux registres npm. Depuis une copie propre du dépôt :

```sh
npm ci
npm test
npm run build
npm run test:ui:all
```

Sous Linux, lancer le dernier parcours dans une session graphique ou sous Xvfb :

```sh
xvfb-run -a npm run test:ui:all
```

`npm run test:ui:all` exécute le parcours de fenêtre principale et les dix parcours spécialisés, dans un ordre fixe. Chaque script reconstruit le projet et emploie des profils et fichiers temporaires. Les durées doivent être relevées par OS, architecture et version de Node/Electron; ne pas comparer des agents ou charges différents comme une régression sans répétition contrôlée.

La workflow `.github/workflows/qualification.yml` épingle les images `macos-26` (arm64), `windows-2025` (x64) et `ubuntu-24.04` (x64), puis exécute `npm ci --foreground-scripts`, les tests métier, le build et tous les parcours Electron. Node 24.24.0 et npm 11.6.2 sont également épinglés. Le lockfile fixe le paquet Electron; sa première résolution de `require("electron")` télécharge à la demande le binaire de la plateforme et vérifie son empreinte publiée. Une étape dédiée exerce ce téléchargement si nécessaire et vérifie la présence de l’exécutable. Linux installe Xvfb et ses bibliothèques Electron. `scripts/measure-qualification.cjs` relève pour chaque commande l’OS, l’architecture, les versions Node/npm/Electron, la durée et la taille totale de `dist/web` quand elle existe. Les sorties, y compris celles de `npm ci` et de l’installation du binaire Electron, sont conservées dans `.qualification-logs/` puis envoyées comme artefact Actions pendant 14 jours même si un job échoue. Les résultats CI sont des tests réels sur ces agents, mais ne qualifient ni toutes les distributions Linux ni tous les matériels.

La workflow peut être déclenchée par `workflow_dispatch` depuis l’onglet Actions ou `gh workflow run qualification.yml --ref <branche>`. GitHub exige que le workflow existe sur la branche par défaut pour autoriser le déclenchement manuel; un accès en écriture au dépôt est requis. Un dépôt GitHub privé suffit, sans rendre le code public. Une exécution distante nécessite néanmoins que la branche soit présente sur ce dépôt. Aucun push n’a été effectué dans cette intervention.

## État et portée des résultats

| Plateforme                     | Tests métier/build                   | Parcours Electron UI                                                 | Qualification fonctionnelle manuelle                                                                                        |
| ------------------------------ | ------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| macOS 27.3 arm64 local         | 145/145 tests; build réussi          | 11/11 parcours réussis hors sandbox; `npm start` relancé après arrêt | Parcours UI vérifiés sur cette machine; coffre fournisseur et installation utilisateur restent à qualifier séparément       |
| Windows x64                    | CI préparée; résultat distant absent | CI préparée; résultat distant absent                                 | Machine Windows requise : install, coffre, dialogues natifs, chemins, ouverture/réouverture SQLite et fichiers exportés     |
| Linux x64                      | CI préparée; résultat distant absent | CI préparée sous Xvfb; résultat distant absent                       | Machine Linux graphique requise : distribution ciblée, coffre déverrouillé, dialogues, chemins, SQLite et fichiers exportés |
| macOS x64, Windows/Linux arm64 | Non exécutés                         | Non exécutés                                                         | Machines ou runners de ces architectures requis avant de les annoncer comme prises en charge                                |

Une exécution CI ne remplace pas la recette manuelle des intégrations système ni l’ouverture des fichiers produits dans des applications externes. Une compilation seule n’est jamais une validation fonctionnelle.

## Mesures à publier à la clôture

Pour chaque agent réel, consigner versions OS/architecture, Node, npm et Electron; durée de `npm ci`, `npm test`, `npm run build` et `npm run test:ui:all`; taille des bundles `dist/web`; et résultat de chaque parcours. Répéter les commandes de mesure sur agent au repos. Les mesures antérieures de sauvegarde 0.8 (1, 16 et 64 Mio) restent propres au Mac de cette recette et ne sont pas transposables aux autres systèmes.

## Mesures et validations locales disponibles

La version applicative est 0.10.0; le schéma reste en version 15, sans migration. Sur macOS 27.3 arm64, Node 24.24.0 et npm 11.6.2, `npm test` passe avec 145/145 tests (2,61 s rapportées par Node) et `npm run build` réussit (environ 0,49 s de bundle Vite). Le renderer fait 569,87 kB minifiés et `dist/web` totalise 2 252 004 octets, logos compris. Les onze parcours UI passent après correction du mécanisme de runtime. `npm start` a aussi été vérifié deux fois avec arrêt propre entre les lancements.

La CI et sa mesure sont préparées, mais aucun job Windows/Linux n’a été exécuté depuis ce dépôt local. Il faut encore des résultats réels CI ou des machines Windows/Linux avant de déclarer ces systèmes qualifiés.

Prettier sur les fichiers concernés et `git diff --check` passent. Le support annoncé doit nommer les systèmes et architectures effectivement essayés. Aucun résultat de plateforme absente ne peut être déduit d’un build croisé.
