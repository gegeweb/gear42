# CI publique et qualification multiplateforme

## Niveaux de CI

La CI de développement (`.github/workflows/ci.yml`) s’exécute sur `ubuntu-24.04` avec Node 24.24.0 et npm 11.6.2. Elle lance `npm ci`, les tests métier et la compilation sur les push et pull requests qui touchent au code. Les changements exclusivement Markdown ou sous `docs/` sont ignorés. Une nouvelle exécution sur la même branche annule la précédente. Le jeton reçoit uniquement `contents: read`.

La qualification complète (`.github/workflows/qualification.yml`) est lancée manuellement depuis Actions (`workflow_dispatch`). Elle conserve six jobs : tests métier et build sur macOS 26 ARM64, Windows Server 2025 x64 et Ubuntu 24.04 x64; puis les onze parcours Electron sur chacun de ces runners. Node 24.24.0, npm 11.6.2 et Electron 45.8.3 restent les versions qualifiées. Linux utilise Xvfb et le trousseau simulé local déjà prévu par les tests. Aucun appel de fournisseur externe n’est effectué.

La compilation des parcours UI s’effectue une seule fois dans chaque job Electron. `npm run test:ui:all` compile puis exécute les onze scénarios. `npm run test:ui:compiled` exécute seulement les scénarios sur `dist/` déjà construit; chaque commande `npm run test:ui:<parcours>` reste autonome et compile avant son scénario. Chaque parcours démarre une nouvelle instance Electron avec des données temporaires indépendantes. Les scénarios ne modifient pas `dist/`.

Chaque job de qualification téléverse les journaux, mesures et données de compilation avec une rétention de 14 jours, même si une étape échoue. Archiver les artefacts importants dans un emplacement local hors dépôt avant expiration. Les rapports peuvent contenir des chemins temporaires et des données de démonstration; aucun secret ni identifiant réel ne doit y être introduit.

## Déclenchement manuel

Depuis l’onglet Actions, choisir « Qualification multiplateforme », puis « Run workflow » sur la branche à qualifier. Le commit doit être présent sur le dépôt distant. Un compte disposant du droit de déclencher un workflow est nécessaire. Le workflow ne reçoit aucun secret, ne publie rien et ne modifie aucun paramètre du dépôt.

Pour en faire une vérification obligatoire de pull request, le mainteneur doit sélectionner le job `Tests métier et compilation · Ubuntu · Node 24.24.0` dans les protections de branche ou les règlesets. Ne pas exiger les noms du workflow de qualification manuelle comme statuts de chaque PR. Vérifier également que les règles autorisent les workflows de pull request provenant de forks et que les actions Marketplace épinglées par SHA sont permises par la politique du dépôt.

## Diagnostic du blocage Windows du run 53116313807

Le run public [53116313807](https://github.com/gegeweb/gear42/actions/runs/53116313807), sur `ba3057c`, a réussi les cinq autres jobs et dix parcours UI Windows. Le onzième scénario, `tests/csv-window.cjs`, a trouvé « Créer la démo » visible, actif et stable. Playwright a terminé le défilement mais a expiré pendant l’action de clic, avant le dispatch du clic. Le journal n’indique donc ni rejet de l’IPC `create`, ni navigation, ni erreur métier. Le symptôme correspond à une fenêtre Electron qui n’est pas activée pour l’entrée native Windows au démarrage du scénario. Le test active explicitement sa fenêtre et attend `document.hasFocus()` avant le premier clic. Ce diagnostic est fondé sur la phase exacte d’échec et doit être confirmé par le prochain runner Windows; il ne prétend pas disposer d’une trace IPC absente du run initial.

Les transitions entre fenêtres CSV sont déjà synchronisées avec `waitForEvent("window")` et `waitForEvent("close")`; les scénarios général, Technique et catalogue appliquent aussi des attentes de fermeture avant de réutiliser une fenêtre. La revue n’a pas supprimé ces attentes ni introduit de retries. Les clics restent des interactions Playwright réelles.

## Mesures

Le run initial mesurait la suite UI complète (recompilations incluses) à 276,986 s sur macOS 26 et 172,922 s sur Ubuntu 24.04. Windows a expiré au parcours CSV après 212,218 s. Sur le poste macOS local, la nouvelle compilation a pris 2,374 s et les onze parcours compilés 104,687 s, soit 107,061 s compilation comprise. Les runners et charges diffèrent; ces valeurs locales ne démontrent pas un gain équivalent sur GitHub Actions. La qualification publique suivante donnera la comparaison par plateforme. La réduction structurelle est vérifiable : onze compilations par job UI deviennent une seule, sans modifier les commandes individuelles de développement.

`scripts/measure-qualification.cjs` lance npm sans `shell: true`, notamment sous Windows. Cela retire l’avertissement DEP0190 et évite la concaténation non échappée des arguments. Il enregistre les versions, la durée, la taille du build et le code de sortie de la commande enfant.
