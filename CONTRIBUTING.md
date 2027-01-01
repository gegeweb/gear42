# Contribuer à Gear42

Merci de contribuer. Le projet est en développement; une proposition peut
être discutée avant un changement important afin de garder la portée
cohérente avec [ROADMAP.md](ROADMAP.md).

## Prérequis et démarrage

- Node.js 24 et npm 11.
- Accès au registre npm pour installer les dépendances.
- Pour les parcours graphiques, un environnement Electron utilisable; sous
  Linux sans session graphique, Xvfb et les bibliothèques Electron requises.

Depuis une copie locale :

```sh
npm ci
npm start
```

## Vérifications

```sh
npm test
npm run build
npm run test:ui:all
```

`npm test` compile TypeScript et exécute les tests métier. `npm run build`
compile et regroupe l’application. `npm run test:ui:all` lance le parcours
général et les dix parcours Electron spécialisés. Sous Linux sans affichage,
utiliser `xvfb-run -a npm run test:ui:all`. Pour une modification ciblée,
exécuter aussi le parcours concerné. Dans la pull request, indiquer les
commandes exécutées et leurs résultats; distinguer un test non exécuté d’un
test réussi.

## Conventions du projet

- Échanges, documentation, issues et pull requests en français; noms,
  commentaires et code source en anglais.
- Lire et respecter [AGENTS.md](AGENTS.md), la conception et la feuille de
  route. Ne pas élargir le périmètre d’un travail sans discussion.
- Préserver l’architecture séparant Electron, services métier et adaptateurs.
- Pour un changement de persistance, préserver les catalogues existants,
  versionner les migrations nécessaires et ajouter des tests de non-régression.
- Ne pas modifier ou affaiblir un test uniquement pour obtenir un résultat
  vert. Ne pas déclarer une plateforme qualifiée sans l’avoir testée.
- Éviter les dépendances nouvelles; justifier leur besoin et leur licence.

## Données, secrets et ressources

- Utiliser uniquement des données fictives ou les exemples du projet dans
  les tests et démonstrations. Ne pas joindre de catalogue réel, base
  SQLite, média privé ou export à une issue ou pull request.
- Garder bases utilisateur, médias, secrets, exports, journaux et fichiers
  générés hors de Git. Ne jamais coller de clé, jeton ou identifiant privé
  dans le code, les tests, les commits ou les journaux.
- Respecter les licences du code, de la documentation, des logos et des
  ressources tierces. Fournir l’attribution et la licence d’une ressource
  ajoutée.

## Proposer et faire relire un changement

1. Rechercher une issue existante ou ouvrir une discussion/issue décrivant
   le besoin et sa portée.
2. Créer une branche depuis `main`, effectuer un changement ciblé et garder
   les fichiers générés et données locales hors de la branche.
3. Ouvrir une pull request avec objectif, choix, limites, tests exécutés et
   captures seulement si elles ne révèlent aucune donnée privée.
4. Répondre aux retours de revue et mettre à jour les vérifications
   pertinentes avant de demander une nouvelle revue.

Une pull request peut recevoir des demandes de modification ou être fermée
si elle sort du périmètre, manque de preuve, introduit un risque de données,
ou ne respecte pas les licences. L’ouverture d’une contribution ne crée pas
de CLA, transfert de droits ni engagement juridique supplémentaire.

## Maîtrise de la CI

La matrice complète macOS, Windows et Linux consomme des ressources CI. Les
contributions doivent privilégier les tests ciblés et les vérifications
locales pertinentes. Ne déclenchez pas de jobs manuellement ou de répétitions
de matrice sans nécessité; les responsables décident de la qualification
complète selon la portée du changement et les quotas disponibles.
