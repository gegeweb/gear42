# Application macOS locale · recette 0.11.0

## Portée

Cette procédure produit un bundle local `Gear42.app` pour macOS ARM64. Elle
sert à la recette du catalogue; elle ne crée ni DMG, ni installateur, ni release.
La version applicative reste 0.10.0 et le schéma SQLite reste 15.

Electron Packager est retenu pour assembler directement le bundle `.app` à
partir du build TypeScript/Vite existant. Electron Forge apporte une chaîne
complète package/make/publish et des hooks ou plugins pour intégrer un bundler;
cela ferait doublon avec les scripts actuels. electron-builder offre davantage
de formats, de configuration de signature et d’installateurs, hors besoin pour
cette recette. Electron Packager est le choix minimal pour produire le bundle
seul. Il est maintenu par l’organisation Electron, utilise BSD-2-Clause, et
la version verrouillée `@electron/packager` 20.3.1 requiert Node.js ≥22.12,
compatible avec Node 24 du projet.

Le packaging conserve les sorties de compilation actuelles :

- `dist/desktop/main.js` comme processus principal et `dist/desktop/preload.js`
  comme preload;
- `dist/web/index.html` et ses ressources comme renderer;
- `dist/desktop/xlsx-worker.mjs` et le worker fournisseur;
- les migrations SQL dans `docs/sql/`;
- les ressources graphiques dans `resources/branding/`.

SQLite utilise `node:sqlite` inclus dans le runtime Node d’Electron; aucune
dépendance SQLite native npm n’est ajoutée. `@napi-rs/canvas` reste utilisé au
build pour dériver le PNG depuis le SVG, et n’est pas une dépendance d’exécution
du bundle. Le packaging vise Electron 45.8.3 ARM64.

## Génération

Pré requis : macOS ARM64, Node.js 24.24.0 et npm 11.6.2 sélectionnés par fnm
via `.node-version`, dépendances du lockfile installées et l’outil système
`/usr/bin/sips`. Le bundle est produit depuis Electron 45.8.3 et embarque son
propre runtime : ni fnm, ni le Node.js du poste, ni npm ne sont nécessaires à
son exécution.

```sh
npm run package:macos
```

La commande compile d’abord le projet, construit un `.icns` depuis le PNG orange
dérivé de `resources/branding/gear42-icon.svg`, puis assemble le bundle sans
passer par `scripts/start-electron.cjs` ni DevelopmentRuntime. `sips` effectue
la conversion native PNG vers ICNS. Sur le macOS de qualification,
`iconutil` rejetait comme « Invalid Iconset » les iconsets générés et ceux
extraits d’une icône système; `sips` a fourni une conversion ICNS valide. Le
PNG source de 512 × 512 pixels fournit donc la représentation intégrée et sa
transparence est conservée.

Le résultat est écrit sous `release/local/`, ignoré par Git :

```text
release/local/Gear42-darwin-arm64/Gear42.app
release/local/Gear42.icns
```

Identifiant stable : `org.gegeweb.gear42`, cohérent avec le dossier de
conception. Le bundle n’est pas signé par Gear42. Les essais de signature ad
hoc du bundle complet rendent le framework Electron inutilisable au lancement
(`dyld` refuse de charger `Electron Framework` dans `Gear42 Helper` et indique
que les Team IDs du processus et du framework ne correspondent pas). Le
problème s’est reproduit avec la signature ad hoc intégrée à Packager et avec
une signature ad hoc appliquée ensuite à la racine du bundle; la signature est
donc exclue de cette procédure. Pas de Developer ID, notarisation,
désactivation Gatekeeper, retrait de quarantaine ou publication. macOS peut
avertir ou bloquer le lancement selon la provenance et les politiques de la
machine.

## Stockage et isolation

Le nom applicatif est `Gear42`. Les emplacements macOS sont :

| Donnée                                    | Depuis les sources                                                         | Bundle local                                                                    |
| ----------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Catalogues SQLite et médias               | `~/Library/Application Support/Gear42/catalogs/`                           | `~/Library/Application Support/Gear42/Packaged/catalogs/`                       |
| Préférences d’enrichissement              | `~/Library/Application Support/Gear42/enrichment/preferences.json`         | `~/Library/Application Support/Gear42/Packaged/enrichment/preferences.json`     |
| Fichier chiffré d’identifiants            | `~/Library/Application Support/Gear42/enrichment/credentials.enc.json`     | `~/Library/Application Support/Gear42/Packaged/enrichment/credentials.enc.json` |
| Données de session Electron, cache inclus | `~/Library/Application Support/Gear42/`                                    | `~/Library/Application Support/Gear42/Packaged/Session/`                        |
| Runtime Electron DevelopmentRuntime       | `~/Library/Application Support/Gear42/DevelopmentRuntime/electron-45.8.3/` | Aucun; runtime embarqué dans `Gear42.app`                                       |

Le bundle définit ses chemins `userData` et `sessionData` avant `ready`. Il ne
lit, ne déplace et ne migre pas les catalogues du développement. Le Keychain
macOS est utilisé par `safeStorage` pour la clé de chiffrement; aucun identifiant
n’est copié. Une reconstruction peut demander une nouvelle autorisation
Keychain, puisque l’application de recette n’a pas d’identité de signature
stable.

Pour les premiers essais, créer un catalogue de test dans l’application
packagée et ne pas ouvrir de catalogue réel existant. Les exports et sauvegardes
doivent être dirigés vers un emplacement choisi par le mainteneur.

## Qualification locale

La validation doit distinguer :

1. compilation de production et génération du bundle;
2. inspection statique : identifiant, architecture des exécutables, présence
   des workers, migrations SQL, renderer, icônes et signature;
3. lancement du bundle hors dépôt et scénarios fonctionnels avec données
   fictives : SQLite, fermeture/réouverture, PDF, CSV, sauvegarde/restauration;
4. validation manuelle du mainteneur : Finder, dialogues macOS, Keychain,
   première ouverture et éventuels avertissements Gatekeeper.

La recette UI existante redirige l’enrichissement vers un serveur local fictif;
aucun fournisseur OpenAI ou LangSearch ne doit être sollicité. Cette procédure
ne qualifie pas la distribution, la notarisation, la mise à jour ou le
fonctionnement sur une autre machine.

## Résultats observés le 1 janvier 2027

- `npm run package:macos` a terminé avec succès; le bundle fait environ 343 MiB,
  annonce la version 0.10.0, l’identifiant `org.gegeweb.gear42` et contient des
  exécutables Mach-O ARM64, les workers, 13 fichiers de migration SQL, le
  renderer, les ressources branding et l’icône ICNS.
- Le bundle a été ouvert et son renderer chargé depuis son URL `app.asar`.
  Un catalogue de démonstration a été créé, fermé, rouvert après relance,
  exporté en CSV, sauvegardé puis restauré comme catalogue distinct. Un PDF
  interne a été généré. Les contrôles `PRAGMA integrity_check` des bases
  présentes sous le stockage packagé ont répondu `ok`.
- `npm test` : 149 tests réussis, aucun échec. `npm run test:ui:all` : onze
  parcours Electron réussis; l’enrichissement utilise le serveur simulé inclus
  dans le test. Ces suites ont été exécutées hors sandbox sur macOS ARM64.
- Le bundle n’a pas de signature Gear42. La signature ad hoc du bundle complet
  a échoué au lancement avec un conflit Team ID entre helper et framework
  Electron; cette signature a été retirée de la procédure. Aucune signature
  Developer ID, notarisation ou validation sur une autre machine n’a été faite.
- La compilation signale toujours un chunk renderer minifié supérieur à
  500 kB. Cela n’a pas empêché le build ni les parcours ci-dessus.

Pour lancer la recette, ouvrir `release/local/Gear42-darwin-arm64/Gear42.app`
dans le Finder. Il est possible de le copier depuis le Finder dans
`~/Applications` pour le retrouver facilement. Aucun Node.js ou npm installé
séparément n’est nécessaire à l’exécution. Les politiques locales de macOS
peuvent afficher un avertissement, puisque le bundle n’est pas signé par Gear42;
ne pas contourner ces contrôles. Utiliser uniquement un catalogue de test
distinct pour la première recette.

## Requalification avec fnm · 1 janvier 2027

Depuis Codex, fnm fournit Node.js 24.24.0, npm 11.6.2 et npx 11.6.2. Le PATH
utilisé pour `npm ci`, les tests, le build et le packaging excluait `.tools`.
`npm ci --foreground-scripts` a installé les dépendances du lockfile. Les 149
tests métier, les onze parcours Electron hors sandbox et la compilation de
production ont réussi. `npm run package:macos` a régénéré le bundle ARM64 de
343 MiB avec Electron 45.8.3; le build conserve l’avertissement Vite sur le
chunk renderer supérieur à 500 kB. Packager affiche aussi un avertissement
non bloquant sur l’extension `.icns` et a créé le bundle attendu.

Le bundle charge le renderer depuis `app.asar`; ses exécutables Mach-O
inspectés sont ARM64. Aucun chemin fnm, Node.js externe ou `.tools` n’a été
trouvé dans l’archive. Le lancement direct a réussi avec un PATH système qui
ne contenait ni fnm, ni Node.js, ni npm.

Limite de cette recette : sur macOS, définir `HOME` à un dossier temporaire
n’a pas redirigé `app.getPath("appData")`. Le catalogue de démonstration de
test créé pendant le lancement se trouve donc dans le stockage appData réel,
sous `Gear42/Packaged/catalogs/`, distinct du stockage DevelopmentRuntime et
des catalogues de développement. Sa base répond `ok` à `PRAGMA integrity_check`
et indique le schéma 15. La fermeture et la réouverture n’ont pas été
qualifiées dans un profil réellement isolé; cette recette ne prétend donc pas
valider la persistance après redémarrage ni l’absence de changement aux
préférences packagées du mainteneur. Le bundle qualifié avant la régénération
a été conservé hors dépôt sous `/private/tmp/Gear42-v0.10.0-before-fnm.app`.

### Installation initiale du runtime Electron

Le paquet npm `electron@45.8.3` ne déclare pas de script lifecycle
d’installation. `npm ci` installe donc le module mais peut laisser absents
`path.txt` et la distribution Electron. La première résolution du module par
Node.js déclenche le téléchargement et écrit ces fichiers; la CI de
qualification exécute déjà ce précontrôle après `npm ci`. Pour une installation
locale propre, exécuter `node -e "require('electron')"` avant les commandes qui
lisent directement `node_modules/electron/path.txt`, notamment `npm start` et
les parcours Electron. Le téléchargement doit être accessible ou disponible
dans le cache Electron.

### Avis de sécurité de la chaîne de packaging

L’audit npm du 1 janvier 2027 signale quatre nœuds de dépendances modérés,
tous réservés au développement et au packaging : `@electron/packager@20.3.1`
(dépendance directe), `@electron/asar@4.3.4`, `@electron/universal@3.0.6` et
`glob@14.0.9` (dépendances transitives). Les avis sont
[GHSA-ph72-6qx5-m2gq](https://github.com/advisories/GHSA-ph72-6qx5-m2gq) et
[GHSA-w4g8-mp59-hhc3](https://github.com/advisories/GHSA-w4g8-mp59-hhc3). Ils
concernent l’énumération de fichiers avec des motifs glob et des noms de
répertoires particuliers; ils ne décrivent ni exécution de code ni traversal
de chemins. L’exposition concerne le parcours de fichiers pendant le
packaging, notamment si l’arbre fourni contient des entrées contrôlées par un
tiers.

Ces quatre paquets sont absents de l’archive inspectée dans `Gear42.app`; ils
ne sont pas des dépendances d’exécution du bundle. npm ne
propose comme correction directe de Packager que la version 18.4.4, une
rétrogradation majeure. Le `glob` 15 corrigé dépasse la plage déclarée par
`@electron/asar@4.3.4`. Packager 20.3.1 et Electron 45.8.3 sont conservés; aucun
override n’est ajouté. Suivre une version amont d’Asar/Packager qui accepte
une version corrigée de `glob`, puis réévaluer l’audit et qualifier le
packaging avant toute mise à jour.

## Choix d’outils

| Outil                | Atouts                                                                                  | Coût pour cette phase                                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Electron Forge       | Pipeline officiel complet, makers, signing/notarization, plugins de build               | Nouvelle configuration et orchestration alors que TypeScript/Vite sont déjà configurés; aucun maker requis pour un `.app` seul |
| electron-builder     | Configuration riche, formats installables et intégration de signature                   | Dépendances et conventions plus larges que le besoin actuel; risque de faire évoluer le build/distribution trop tôt            |
| `@electron/packager` | Assemble un bundle `.app`, fixe l’icône et le bundle ID, sans remplacer le build actuel | Nécessite un petit script Gear42 et la qualification explicite des ressources hors `dist`                                      |

Références : [cycle de build Forge](https://forge.electronjs.org/core-concepts/build-lifecycle/),
[options Packager](https://electron.github.io/packager/main/interfaces/Options.html),
[macOS electron-builder](https://www.electron.build/v26/docs/mac/),
[chemins Electron](https://www.electronjs.org/docs/latest/api/app/),
[safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage/).
