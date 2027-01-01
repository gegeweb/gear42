# Protocole de recette isolée

## État de qualification du chantier

La recette finale du mainteneur a validé 18 contrôles sur 18. La qualification automatisée de ce chantier a rapporté 159 tests métier, onze parcours Electron, cinq groupes `recette:auto` et une compilation réussis. La session finale de recette est conservée sous `.qualification-runs/2027-01-01T21-03-30-156Z-99580/` (dossier ignoré par Git), avec manifestes, résultats, rapport, captures, PDF et journaux. Les coûts API n’ont pas été mesurés; les fournisseurs de qualification sont simulés et aucun fournisseur réel n’a été sollicité.

Deux essais indépendants ont précédé cette clôture : le premier a lancé Electron et créé un catalogue synthétique, mais n’a pas démontré l’isolation complète et n’a pas détecté le dialogue article après `Consulter`; aucune anomalie applicative n’en a été déduite. Le second a été favorable avec réserves. Les parcours communs automatisés et la recette finale ont ensuite confirmé le flux. Ces résultats ne qualifient pas un bundle macOS. Les écritures natives possibles hors chemins contrôlés, les PDF scannés sans couche texte, l’absence d’OCR et les limites des sources documentaires restent des réserves explicites.

## Portée et limites

Les commandes `recette` et `recette:auto` lancent l’application de développement avec `GEAR42_QUALIFICATION_DIR`. Le processus principal configure les chemins Electron avant `app.whenReady()` et avant la création des services. Un chemin invalide, relatif, résolu vers un chemin productif ou chevauchant les chemins de production fait échouer le démarrage avant l’ouverture d’un catalogue.

Le dossier d’une session est conservé dans `.qualification-runs/<session>/`, ignoré par Git. Il contient `session.json`, `isolation.json`, `results.json`, `rapport.md`, `screenshots/`, `exports/`, `logs/`, `native-temp/` et les profils de chaque scénario. En recette automatisée, chaque processus Electron écrit son propre manifeste avant les opérations métier; le runner produit aussi un manifeste agrégé avec les chemins observés par scénario. Les sessions ne sont pas nettoyées automatiquement. Ne supprimer que les dossiers créés par l’infrastructure de qualification après inspection de leur nom et contenu.

Le manifeste applicatif rapporte les chemins configurés et lus via Electron pour `appData`, `userData`, `sessionData`, `cache`, `temp` et `logs`, ainsi que le répertoire temporaire natif transmis au processus. Le chemin de catalogue résulte de `userData/catalogs`; préférences et cache d’enrichissement restent sous `userData`; médias et sauvegardes sont stockés avec les catalogues ou dans les destinations de recette. Le parcours d’isolation vérifie aussi des écritures réelles : SQLite sous `userData/catalogs` et cache disque Chromium sous `sessionData/Cache/Cache_Data` avec Electron 45.8.3. Les exports automatisés de ce protocole sont placés sous `exports/`.

Cette protection couvre les données contrôlées par Gear42 et les chemins Electron configurables. Elle ne prétend pas détourner les écritures natives que macOS, Launch Services ou d’autres services système peuvent effectuer hors de ces chemins. `isolation.json` décrit cette limite. Le runtime de développement Electron peut être réutilisé par les parcours Electron historiques; il ne contient ni catalogue ni préférences applicatives. Les commandes `recette*` utilisent directement la distribution Electron du projet et ne lancent aucun bundle Gear42 packagé.

En mode qualification, l’import et la lecture des clés API de production sont désactivés. Aucun fournisseur externe n’est appelé. Les tests qui exercent l’enrichissement démarrent un serveur HTTP local déterministe et injectent des clés fictives propres au scénario. Les dialogues natifs d’ouverture et d’enregistrement sont limités à la session, y compris après résolution des liens symboliques. L’interface indique visiblement le mode qualification.

## Commandes

```sh
npm run recette
npm run recette:auto
npm run recette:auto -- --only=ARTICLE-UI,ENRICHISSEMENT-UI
```

`recette` compile, crée une session isolée puis ouvre Gear42 de manière interactive. Les données restent disponibles après fermeture. Le terminal donne le chemin de session. Les catalogues présents sont synthétiques; ne pas copier un catalogue utilisateur dans cette session.

`recette:auto` compile et exécute les parcours Playwright ciblés. `--only` accepte une liste d’identifiants séparés par des virgules : `ISOLATION-UI`, `ARTICLE-UI`, `ENRICHISSEMENT-UI`, `PUBLICATION-UI` et `TECHNIQUE-UI`. Une exécution partielle n’est pas une qualification complète. Le code de sortie vaut zéro uniquement si chaque scénario choisi réussit.

Les tests métier restent exécutés par `npm test`; `npm run test:ui:all` conserve les onze parcours historiques. Sous macOS, lorsque Electron échoue dans le sandbox avant de charger l’application avec les symptômes Launch Services connus, exécuter les parcours Electron hors sandbox conformément à `AGENTS.md`. Aucun nouveau bundle macOS ne doit être qualifié par cette procédure.

## Rapports et preuves

`isolation.json` est écrit par Electron avant `app.whenReady()` et avant les opérations métier. Il n’inclut aucun secret. Chaque lancement de scénario possède un manifeste distinct. `results.json` et `rapport.md` sont produits par le runner depuis le code de sortie effectivement observé. Chaque ligne du rapport précise le scénario, le critère, l’observation, le statut, la durée, la nature du contrôle et les preuves.

Les statuts utilisés sont Réussi et Échoué pour les scénarios exécutés; un scénario non sélectionné n’est pas déclaré réussi. Les sorties de processus sont conservées sous `logs/`. Les captures peuvent être produites sous `screenshots/`; leur présence n’indique pas qu’elles ont été examinées visuellement. Les PDF produits par les parcours sont conservés sous `exports/`. La recette ne prétend pas remplacer l’inspection humaine des thèmes, langues, fenêtres étroites et détails visuels.

`CSV-WINDOW` relève des onze parcours Electron et ne fait pas partie des cinq groupes sélectionnables de `recette:auto`.

La lecture SQLite dans certains scénarios est une vérification complémentaire après une action UI. Elle vise exclusivement le chemin de catalogue de la session.

## Scénarios actuels

- `ISOLATION-UI` vérifie les chemins effectifs, l’indisponibilité des clés, le cache Chromium et la création du catalogue dans la session isolée.
- `ARTICLE-UI` : crée la démo via l’interface, attend l’apparition du panneau `Consulter`, ouvre la fenêtre article, crée marque et famille dans un brouillon, enregistre et exerce la publication PDF. Les vérifications supplémentaires lisent le catalogue isolé.
- `ENRICHISSEMENT-UI` : utilise un serveur local simulé, des clés fictives temporaires, un PDF synthétique textuel et les gardes de révision existantes. Il vérifie l’absence d’appel durant la lecture et l’ajout, l’analyse IA d’un PDF seul et d’un extrait manuel seul sans LangSearch, la sélection mixte Web/fichier/extrait manuel, l’exclusion d’une source désélectionnée et la non-réutilisation du cache entre sélections différentes. Il contrôle les rectangles des libellés et cases, la recherche officielle et élargie, puis produit des captures FR sombres du workspace, de la sélection et de la fenêtre étroite.
- `CSV-WINDOW` : le parcours Electron vérifie le titre natif « Échanges de données — Gear42 », le redimensionnement et la largeur du contenu. `GEAR42_PREVIEW=<dossier>` produit `exchange-csv-fr-dark.png` et `exchange-csv-fr-dark-resized.png`.
- `PUBLICATION-UI` : produit et contrôle des documents PDF depuis l’interface.
- `TECHNIQUE-UI` : couvre l’édition et la consultation des caractéristiques techniques.

Ces parcours réutilisent les tests Electron existants. Les contrôles géométriques ciblent le défaut des libellés d’enrichissement et la fenêtre étroite de cet espace; ils ne remplacent pas une inspection de toutes les langues, tous les thèmes ou tous les formats de fenêtre. La recette vérifie les étapes de recherche, sélection et analyse, mais n’établit pas à elle seule une qualification visuelle exhaustive FR/EN et clair/sombre.

## Lecture de fichiers fournisseurs

`Lire un fichier fournisseur` accepte les fichiers PDF, TXT, CSV et TSV locaux. TXT/CSV/TSV sont décodés en UTF-8 strict, jusqu’à 500 Ko. PDF est extrait localement avec PDF.js dans un worker, jusqu’à 16 Mo, 150 pages et 500 Ko de texte; l’extraction est bornée à 20 secondes. Une page sans couche texte exploitable (PDF numérisé) ne peut pas être lue : l’OCR n’est pas implémenté.

La lecture locale ne déclenche ni recherche LangSearch ni analyse IA. Elle remplit l’éditeur d’extrait et les lignes reconnues sont proposées par le parseur déterministe; l’ajout au brouillon reste une action distincte. Les extraits de fichier et manuels peuvent aussi être ajoutés au dossier documentaire commun. Plusieurs sources Web, fichiers et extraits manuels peuvent y être combinés, consultés, modifiés, sélectionnés, désélectionnés ou retirés. Les sources locales ne sont pas qualifiées automatiquement d’officielles. Une source désélectionnée n’est pas transmise au modèle.

L’extraction locale et l’analyse IA sont deux actions séparées. La première n’appelle aucun fournisseur. La seconde demande une confirmation explicite, puis transmet au fournisseur d’analyse uniquement les extraits textuels sélectionnés (jusqu’à cinq sources et 20 000 caractères cumulés), sans fichier binaire ni chemin local absolu. L’analyse IA de sources locales seules ne requiert pas LangSearch. L’empreinte de cache comprend les identités et empreintes des contenus sélectionnés, afin qu’une sélection différente ne réutilise pas une analyse antérieure. Les décisions conservent la provenance, l’origine, la page/ligne et les références d’extraits nécessaires.

Une source locale peut atteindre 8 000 caractères; le texte ajouté au dossier est tronqué explicitement si nécessaire. Une page PDF sans couche texte exploitable (PDF numérisé) ne peut pas être lue : l’OCR n’est pas implémenté.

## Recette interactive et exploratoire indépendante

1. Vérifier branche, révision, version Node/npm et `git status`.
2. Exécuter `npm run recette:auto`; lire le `rapport.md` créé et confirmer que les scénarios bloqués ou échoués restent visibles.
3. Examiner `isolation.json` de chaque scénario et vérifier que les chemins observés se trouvent dans sa session.
4. Exécuter `npm run recette` et vérifier la bannière « MODE QUALIFICATION ».
5. Créer uniquement des articles fictifs; fermer, relancer la même session en conservant son `GEAR42_QUALIFICATION_DIR` si une session persistante doit être inspectée.
6. Contrôler les captures et PDF pertinents; distinguer leur production de leur inspection.
7. Ne jamais fournir de clé réelle ni sélectionner un catalogue réel. Ne pas lancer un bundle packagé réel dans une qualification non isolée.

Pour une nouvelle session Codex : lire `AGENTS.md` et ce document, exécuter `npm run recette:auto`, puis lire le chemin de session affiché, `rapport.md`, `results.json` et les manifestes. Examiner les captures/PDF ciblés; ne reconstruire ni le lanceur Playwright ni les fixtures.

## Plan de qualification V1 à réaliser

Les commandes actuelles qualifient le modèle SQLite par catalogue. Elles ne configurent ni PostgreSQL ni un partage multiposte. Le manifeste local ne prouve aucune isolation distante. Préserver les tests historiques et ajouter les contrôles ci-dessous au rythme des [étapes V1](../ROADMAP.md#trajectoire-v1).

### Environnements futurs

1. **Contrats locaux** sur profils SQLite synthétiques distincts. Distinguer le schéma 16 de l’initialisation vierge du modèle commun. Les anciennes bases restent hors des essais.
2. **Automatisation PostgreSQL** sur une instance temporaire reproductible, version identifiée, base et rôle restreint propres au scénario, dépôt de fichiers jetable. Refuser toute cible sans identité de qualification vérifiée. Aucune découverte de serveur ni reprise implicite des profils habituels.
3. **Qualification réelle ultérieure** sur le serveur local du responsable, après autorisation, avec base, utilisateur et partage dédiés. Deux postes et deux sessions. Tester les droits, le certificat, les interruptions et les accès concurrents. Aucun secret, chemin de production ou paramètre de connexion confidentiel dans le rapport. Cette étape reste distincte de l’automatisation.

### Matrice commune aux deux moteurs

| Situation                                                                           | Preuve attendue                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Référentiel neuf, second catalogue, article sans affectation puis partagé           | Premier catalogue présent, dernier retrait refusé même en concurrence, un seul article commun, deux codes et deux personnalisations indépendants                                                                                               |
| Propriété créée dans A et exclue dans B                                             | Dictionnaire partagé, aucune activation implicite dans B, valeur historique et provenance conservées. Rejouer la taxonomie d’impédance et les cas générique, interne et immatériel                                                             |
| Deux sessions, même révision puis commandes divergentes                             | Un gagnant, conflit explicite et brouillon conservé. Deux écritures contextuelles indépendantes doivent rester possibles                                                                                                                       |
| Désactivation pendant création de lien, tentative de cycle concurrent, réactivation | Aucun lien actif invalide, suspension et reprise contrôlées, historique complet, simulations cohérentes                                                                                                                                        |
| Annulation avant commit, panne après écriture partielle, interruption avant accusé  | Aucun effet partiel. Après reconnexion, rapprocher l’opération avec le journal, ne jamais doubler une révision. Simuler les pannes de stockage local et tester les coupures réseau sur serveur                                                 |
| Document identique ajouté depuis deux clients, montage absent ou divergent          | Une identité de contenu vérifiée, versions et crédits intacts, droits communs prioritaires, panne explicite sans substitution locale                                                                                                           |
| Enrichissement simulé et PDF public/interne                                         | Aucun appel à la lecture, extraits sélectionnés seulement, révision contrôlée, portée des décisions, preuve non publiée sans droit, langue et audience exactes                                                                                 |
| CSV/XLSX/ODS sur les mêmes données                                                  | Résultats équivalents, conversions visibles, contenu actif inerte, conflit sans écrasement, rapport et conservation des identifiants texte                                                                                                     |
| Sauvegarde puis restauration isolée, archive de A avec dépendances                  | Empreintes et révisions vérifiées, absence de secrets et de données contextuelles de B, refus de corruption et de remplacement implicite                                                                                                       |
| SQLite → PostgreSQL → SQLite puis trajet inverse                                    | Comparer par identifiant et révision les projections triées, décimaux exacts, dates, associations, journaux, sources, médias, crédits et résultats de recherche. Comparer les contenus PDF utiles indépendamment des métadonnées de génération |

Exécuter les mêmes contrats métier via une fabrique de session par moteur. Ajouter les contrôles propres aux migrations de chaque moteur, notamment schéma trop récent, interruption et reprise. Pour les parcours UI, conserver FR/EN, clair/sombre et système, fenêtre étroite, prévention de perte des brouillons et fournisseurs simulés. Joindre les versions, résultats observés, échecs et limites aux manifestes de recette. Distinguer preuves produites et effectivement inspectées.

### Mesures proposées

Générer par graine fixe des séries de 100, 1 000 puis 10 000 références fictives réparties entre deux catalogues avec une moitié commune. Inclure une arborescence profonde, plusieurs révisions, libellés Unicode, documents dupliqués et graphes imbriqués. Mesurer à froid puis à chaud ouverture, recherche, chargement de fiche, sauvegarde concurrente, import et export. Relever médiane et p95 sur répétitions documentées, mémoire, taille des messages IPC et nombre d’allers-retours SQL. Identifier machine, moteur, volume documentaire et latence réseau. Ces tailles sont des hypothèses de travail. Fixer les seuils après mesure de référence, sans en déduire une capacité annoncée.

## Nettoyage

Les sessions sont conservées volontairement pour inspection et comparaison. Après accord sur leur suppression, supprimer uniquement un dossier identifié sous `.qualification-runs/`; ne pas utiliser une variable de chemin non vérifiée avec une suppression récursive. Les fichiers suivis, catalogues réels, secrets et préférences utilisateur ne font pas partie du nettoyage.
