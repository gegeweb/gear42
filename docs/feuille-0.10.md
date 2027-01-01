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

La workflow `.github/workflows/qualification.yml` épingle les images `macos-26` (arm64), `windows-2025` (x64) et `ubuntu-24.04` (x64), puis exécute `npm ci --foreground-scripts`, les tests métier, le build et les onze parcours Electron. Node 24.24.0 et npm 11.6.2 sont également épinglés. Le lockfile fixe le paquet Electron; sa première résolution de `require("electron")` télécharge à la demande le binaire de la plateforme et vérifie son empreinte publiée. Une étape dédiée exerce ce téléchargement si nécessaire et vérifie la présence de l’exécutable. Linux installe Xvfb et les bibliothèques Electron. Le scénario E2E d’enrichissement substitue des identifiants fictifs conservés uniquement en mémoire et redirige les requêtes vers son serveur local `127.0.0.1`; il ne contacte aucun fournisseur et ne teste pas le coffre système. `scripts/measure-qualification.cjs` relève l’OS, l’architecture, les versions Node/npm/Electron, la durée et la taille de `dist/web`. Les journaux sont envoyés comme artefacts Actions pendant 14 jours, y compris en cas d’échec. Ces résultats qualifient les agents et parcours testés, pas toutes les distributions Linux ni tous les matériels.

La workflow peut être déclenchée par `workflow_dispatch` depuis l’onglet Actions ou `gh workflow run qualification.yml --ref <branche>`. GitHub exige que le workflow existe sur la branche par défaut pour autoriser le déclenchement manuel; un accès en écriture au dépôt est requis. Un dépôt GitHub privé suffit, sans rendre le code public. Une exécution distante nécessite que la branche soit présente sur ce dépôt.

## État et portée des résultats

| Plateforme qualifiée              | Tests métier et build                                     | Parcours Electron UI                                  | Validation manuelle restant à faire                                                                                |
| --------------------------------- | --------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| macOS 26 ARM64 · GitHub Actions   | 145/145 tests; build réussi                               | 11/11 réussis                                         | Coffre système, installation utilisateur et intégrations natives sur un poste graphique                            |
| Windows Server 2025 x64 · Actions | 144 réussis, 1 test macOS uniquement ignoré; build réussi | 11/11 réussis                                         | Coffre système, installation utilisateur, chemins et fichiers exportés sur un poste Windows                        |
| Ubuntu 24.04 x64 · Actions/Xvfb   | 144 réussis, 1 test macOS uniquement ignoré; build réussi | 11/11 réussis                                         | Coffre Secret Service réel, distribution et session graphique, installation et dialogues natifs sur un poste Linux |
| macOS 27.3 ARM64 · poste local    | 145/145 tests; build réussi                               | 11/11 réussis; `npm start` relancé après arrêt propre | Vérification locale du runtime Electron; installation utilisateur et coffre réel restent séparés de cette recette  |
| macOS x64, Windows/Linux ARM64    | Non exécutés                                              | Non exécutés                                          | Ces architectures ne sont pas qualifiées                                                                           |

Une exécution CI ne remplace pas la recette manuelle des intégrations système ni l’ouverture des fichiers produits dans des applications externes. Une compilation seule n’est jamais une validation fonctionnelle.

## Historique Git et exclusions

À `47d3dcd`, l’audit a parcouru les 18 commits accessibles depuis les branches et tags, soit 422 objets blob. Les motifs de clés privées, clés AWS, jetons GitHub et clés OpenAI n’ont trouvé aucune correspondance. Deux correspondances au motif générique `token` proviennent des jetons de révision de catalogue dans `tests/catalog-items.cjs` et `tests/xlsx.cjs`; ce ne sont pas des identifiants d’accès. Aucun nom de fichier `.env`, base de données ou clé privée n’apparaît dans les objets suivis.

`.gitignore` exclut `node_modules/`, `dist/`, `release/`, les `.env*`, `.tools/`, `.qualification-logs/`, `media/`, `exports/`, `catalogs/`, `*.sqlite*` et `.DS_Store`. `git check-ignore` a confirmé les motifs secrets et générés; l’état local montre les dépendances, bundles, outils, exports et fichiers système ignorés. Le fichier `AGENTS.md` conserve sa modification locale préexistante et reste hors index.

## Mesures du runner GitHub Actions

Run final vert : [GitHub Actions 53065833456](https://github.com/gegeweb/gear42/actions/runs/53065833456), commit `53ace381611d1659f4cb350405209bf0f9c1ecd6`. Les six jobs métier/build/UI ont réussi. Les onze parcours UI sont passés sur chacun des trois runners. Chaque ligne représente une seule exécution; ces durées sont conservées comme référence pour ces agents et ne constituent pas une base de comparaison contrôlée.

| Runner (version rapportée)                  | Node / npm / Electron     | `npm ci` rapporté par npm | `npm test` mesuré | `npm run build` mesuré | `npm run test:ui:all` mesuré |       `dist/web` |
| ------------------------------------------- | ------------------------- | ------------------------: | ----------------: | ---------------------: | ---------------------------: | ---------------: |
| macOS 26 · Darwin 25.6.0 · ARM64            | 24.24.0 / 11.6.2 / 45.8.3 |                       1 s |           9,200 s |                3,680 s |                    176,398 s | 2 252 004 octets |
| Windows Server 2025 · 10.0.26100 · x64      | 24.24.0 / 11.6.2 / 45.8.3 |                       4 s |         115,294 s |               11,019 s |                    267,608 s | 2 252 019 octets |
| Ubuntu 24.04 · noyau 7.0.0-1020-azure · x64 | 24.24.0 / 11.6.2 / 45.8.3 |                       3 s |          33,566 s |               10,401 s |                    228,769 s | 2 252 004 octets |

`npm ci` reprend le temps affiché par npm; les autres commandes utilisent le chronomètre monotone du script. Les rapports originaux donnent macOS 145 réussis, 0 échoué, 0 ignoré; Linux 144 réussis, 0 échoué, 1 ignoré; Windows 144 réussis, 0 échoué, 1 test explicitement limité à macOS ignoré. L’incohérence Linux du relevé précédent (145/145) est corrigée d’après le rapport `npm test` archivé. Les artefacts Actions conservaient les journaux et mesures pendant 14 jours et ont été archivés dans `~/Developer/Qualification/Gear42/v0.10.0/53065833456`, hors dépôt. Le fichier JavaScript principal pèse 569,87 kB minifiés (181,96 kB gzip); Vite conserve son avertissement de chunk supérieur à 500 kB. Ces mesures restent une référence, sans optimisation engagée dans ce jalon. Les mesures de sauvegarde 0.8 (1, 16 et 64 Mio) restent propres au Mac de cette recette et ne sont pas transposables aux autres systèmes.

## Mesures et validations locales disponibles

La version applicative est 0.10.0 et concorde dans `package.json`, `package-lock.json` et le README; le schéma SQLite reste en version 15, sans migration. Le texte officiel de `LICENSE` est inchangé et les déclarations SPDX sont `GPL-3.0-or-later`. Sur macOS 27.3 ARM64 local, `npm test` passe avec 145/145 tests (2,61 s rapportées par Node), `npm run build` réussit et `npm start` a été vérifié deux fois avec arrêt propre. Les fermetures des fenêtres article, technique et CSV attendent maintenant l’événement de fermeture et tolèrent la fermeture native pendant le clic; une attente de 10 s signale toute fermeture manquante. Les runs `53063824487` et `53065191642` ont exposé ces courses dans les parcours technique et CSV. Les corrections des commits `3cb03e9` et `53ace38` sont validées par le run vert ci-dessus. Le run de suivi `53062456398` a fini annulé alors que seul son job UI macOS restait actif; GitHub n’a fourni aucun journal final permettant d’identifier l’étape suspendue. Les courses de fermeture observées ensuite sont une cause plausible, sans preuve qu’elles expliquent à elles seules cet ancien run; il n’est pas compté comme résultat de qualification.

Limites non couvertes : coffre de secrets système réel, intégrations natives, installation et mise à jour sur les postes d’utilisateurs, autres versions/distributions et architectures, ainsi que création de paquets distribuables (aucun paquet n’est configuré). Les runners CI ne remplacent pas ces validations manuelles.

Le commit de qualification `53ace38` est la référence de code. Le blocage de facturation GitHub Actions interdit une nouvelle exécution; elle n’est pas requise pour la clôture, car les commits postérieurs à `53ace38`, y compris `f671b13` et le commit de clôture, modifient exclusivement `README.md`, `ROADMAP.md` et cette feuille. Aucun code applicatif, test, dépendance ou workflow n’y est modifié. Les runs antérieurs, dont `53062456398`, sont à distinguer du run final vert `53065833456`. Le jalon 0.10.0 est terminé sur le périmètre qualifié. Le support annoncé doit nommer les systèmes et architectures effectivement essayés. Aucun résultat de plateforme absente ne peut être déduit d’un build croisé.
