# CI publique et qualification multiplateforme

## Niveaux de CI

La CI de développement (`.github/workflows/ci.yml`) s’exécute sur `ubuntu-24.04` avec Node 24.24.0 et npm 11.6.2. Elle lance `npm ci`, les tests métier et la compilation sur les push et pull requests qui touchent au code. Les changements exclusivement Markdown ou sous `docs/` sont ignorés. Une nouvelle exécution sur la même branche annule la précédente. Le jeton reçoit uniquement `contents: read`.

La qualification complète (`.github/workflows/qualification.yml`) est lancée manuellement depuis Actions (`workflow_dispatch`). Elle conserve six jobs : tests métier et build sur macOS 26 ARM64, Windows Server 2025 x64 et Ubuntu 24.04 x64; puis les onze parcours Electron sur chacun de ces runners. Node 24.24.0, npm 11.6.2 et Electron 45.8.3 restent les versions qualifiées. Linux utilise Xvfb et le trousseau simulé local déjà prévu par les tests. Aucun appel de fournisseur externe n’est effectué.

La compilation des parcours UI s’effectue une seule fois dans chaque job Electron. `npm run test:ui:all` compile puis exécute les onze scénarios. `npm run test:ui:compiled` exécute seulement les scénarios sur `dist/` déjà construit; chaque commande `npm run test:ui:<parcours>` reste autonome et compile avant son scénario. Chaque parcours démarre une nouvelle instance Electron avec des données temporaires indépendantes. Les scénarios ne modifient pas `dist/`.

Chaque job de qualification téléverse les journaux, mesures et données de compilation avec une rétention de 14 jours, même si une étape échoue. Archiver les artefacts importants dans un emplacement local hors dépôt avant expiration. Les rapports peuvent contenir des chemins temporaires et des données de démonstration; aucun secret ni identifiant réel ne doit y être introduit.

## Déclenchement manuel

Depuis l’onglet Actions, choisir « Qualification multiplateforme », puis « Run workflow » sur la branche à qualifier. Le commit doit être présent sur le dépôt distant. Un compte disposant du droit de déclencher un workflow est nécessaire. Le workflow ne reçoit aucun secret, ne publie rien et ne modifie aucun paramètre du dépôt.

Lecture seule de la configuration au 1er janvier 2027 : le ruleset actif `Protect main` interdit la suppression et le non-fast-forward, sans statut CI obligatoire. Pour rendre la CI de développement obligatoire, le mainteneur doit ajouter le job `Tests métier et compilation · Ubuntu · Node 24.24.0` à la règle des statuts requis. Ne pas exiger les noms du workflow de qualification manuelle sur chaque PR. Vérifier également que les pull requests de forks peuvent déclencher la CI sans secrets et que les actions épinglées par SHA sont permises par la politique du dépôt. Aucun paramètre de sécurité du dépôt n’a été modifié dans cette intervention.

## Diagnostic du blocage Windows du run 53116313807

Le run public [53116313807](https://github.com/gegeweb/gear42/actions/runs/53116313807), sur `ba3057c`, a réussi les cinq autres jobs et dix parcours UI Windows. Le onzième scénario, `tests/csv-window.cjs`, a trouvé « Créer la démo » visible, actif et stable. Playwright a terminé le défilement mais a expiré pendant l’action de clic, avant le dispatch du clic. Le journal n’indique donc ni rejet de l’IPC `create`, ni navigation, ni erreur métier. Le symptôme correspondait à une fenêtre Electron qui n’était pas activée pour l’entrée native Windows au démarrage du scénario. Le test active explicitement sa fenêtre et attend `document.hasFocus()` avant le premier clic. Le parcours CSV est ensuite passé sur Windows Server 2025 dans le run `53120463339`, sans changement d’IPC ni de logique métier; les onze parcours sont verts sur les trois systèmes. Cela confirme la correction de synchronisation du focus. Le run initial ne contenait pas de trace IPC montrant un rejet métier.

Les transitions entre fenêtres CSV sont déjà synchronisées avec `waitForEvent("window")` et `waitForEvent("close")`; les scénarios général, Technique et catalogue appliquent aussi des attentes de fermeture avant de réutiliser une fenêtre. La revue n’a pas supprimé ces attentes ni introduit de retries. Les clics restent des interactions Playwright réelles.

## Mesures

Le run initial mesurait la suite UI complète (recompilations incluses) à 276,986 s sur macOS 26 et 172,922 s sur Ubuntu 24.04. Windows a expiré au parcours CSV après 212,218 s. Dans `53120463339`, le build UI a pris 9,103 s sur macOS 26, 9,040 s sur Windows Server 2025 et 5,505 s sur Ubuntu 24.04; les onze parcours compilés ont pris respectivement 178,580 s, 139,673 s et 98,784 s. Compilation et parcours réunis : 187,683 s sur macOS (−32,2 % par rapport au run réussi précédent) et 104,289 s sur Ubuntu (−39,7 %). Le run Windows précédent était en échec; son temps n’est pas une base complète comparable. Sur le poste macOS local, le build a pris 2,374 s et les onze parcours 104,687 s (107,061 s au total). La réduction structurelle est vérifiable : onze compilations par job UI deviennent une seule, sans modifier les commandes individuelles de développement.

## Résultat de la qualification publique

Commit qualifié : `794af01b20ce98295a64feb8b80a8710dd1310a0`. Le [run 53120463339](https://github.com/gegeweb/gear42/actions/runs/53120463339) a terminé en 3 min 43 s avec six jobs réussis. Les trois jobs de tests métier ont 145 tests sur macOS (145 réussis), et 145 tests sur Windows/Linux (144 réussis et un test macOS explicitement ignoré); aucun échec. Les onze parcours Electron réussissent sur chacune des trois plateformes (33/33). Aucun avertissement DEP0190 ne figure dans les journaux téléchargés. Node 24.24.0, npm 11.6.2 et Electron 45.8.3 sont consignés dans les rapports.

Les six artefacts ont été archivés hors dépôt dans `~/Developer/Qualification/Gear42/Public-Baseline/53120463339/`. Le run de CI de développement [53120436223](https://github.com/gegeweb/gear42/actions/runs/53120436223) a également réussi sur Ubuntu 24.04. Le commit `794af01` contient le code et la documentation de l’intervention; les budgets et paramètres de sécurité GitHub n’ont pas été modifiés.

`scripts/measure-qualification.cjs` lance npm sans `shell: true`, notamment sous Windows. Cela retire l’avertissement DEP0190 et évite la concaténation non échappée des arguments. Il enregistre les versions, la durée, la taille du build et le code de sortie de la commande enfant.
