# Trajectoire de Gear42

- 0.1.0 — Electron, React, TypeScript, SQLite, migrations, catalogues indépendants, FR/EN, navigation trois volets, thème sombre, menu natif, À propos et démonstration.
- 0.2.0 — Articles, familles, recherche, consultation, édition, historique et définition du format rédactionnel avec références de propriétés.
- [0.3.0 — Dictionnaire technique et gestion des propriétés](docs/feuille-0.3.md) — Ordre validé. [Schémas 4 à 8](docs/modele-0.3.md) et [étapes 5 à 10 vérifiées en local](docs/technique-0.3.md).

La [trajectoire V1](#trajectoire-v1) tient compte des décisions postérieures aux premiers jalons. Les bilans datés ci-dessous conservent leur périmètre historique.

## Priorités retenues à partir de la 0.3.0

**0.4.0 validée localement** — Voir la [recette consolidée](docs/feuille-0.4.md). Version et schéma SQLite 10. Le jalon n’est pas préparé pour diffusion.

**Livrer ensemble l’enrichissement assisté et la génération de fiches produit PDF.** L’utilisateur doit pouvoir gérer ses références, retrouver un équipement, compléter ses caractéristiques à partir de sources identifiées, vérifier les données et publier la fiche avec son image principale. La gestion d’une image par article est prioritaire même sans médiathèque.

Le report des catalogues PDF multiproduits, des collections et des plans de chargement est validé. La médiathèque avancée peut attendre la V2. Le socle documentaire partagé est requis en V1. Ces reports ne concernent ni la base articles, ni les échanges de catalogues, ni les preuves attachées aux valeurs.

### Ordre de livraison historique

La 0.3.0 fournit déjà le dictionnaire, les sources et l’aperçu FR/EN nécessaires à une première fiche.

| Jalon                                                                                  | Résultat pour l’utilisateur                                                                                                                          | Recette décisive                                                                                                                                          |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [0.4.0](docs/feuille-0.4.md)                                                           | Base article, CSV simple dans les deux sens, image principale, enrichissement assisté et fiche PDF A4 individuelle                                   | Importer une référence, examiner une proposition sourcée, valider, rouvrir et générer un vrai PDF conforme aux données enregistrées.                      |
| [0.5.0](docs/feuille-0.5.md)                                                           | ✅ Validée localement — échanges complets CSV/XLSX, profils fournisseurs et revue par lots supervisée                                                | Réimporter réponses complexes, traductions et références d’images sans doublon ni effacement implicite.                                                   |
| [0.6.0](docs/feuille-0.6.md)                                                           | ✅ Validée localement — [Accessoires et conditionnements](docs/associations-logistique.md), dont les flight-cases                                    | Retrouver accessoires, caisses et capacités depuis les deux articles et sélectionner les relations publiables sur la fiche.                               |
| [0.7.0](docs/feuille-0.7.md)                                                           | ✅ Validée localement — ensembles, compatibilités persistantes et calculateur logistique                                                             | Résoudre les besoins et comparer des chargements enregistrés avec restitution filtrée dans les fiches et PDF.                                             |
| [0.8.0](docs/feuille-0.8.md)                                                           | ✅ Validée localement — sauvegarde catalogue vérifiable et restauration non destructive                                                              | Restaurer une sauvegarde contrôlée comme nouveau catalogue sans remplacer l’original.                                                                     |
| [0.9.0 · enrichissement global individuel](docs/proposition-enrichissement-assiste.md) | ✅ Enrichissement individuel, recettes X8/DM3/LA12X, validations et clôture Git locale terminés                                                      | API froid/chaud, décisions persistées et démarrage Electron corrigé; instrumentation, limites et diagnostics consignés.                                   |
| [0.10.0 · qualification multiplateforme](docs/feuille-0.10.md)                         | ✅ Terminée — run 53065833456 vert sur macOS 26 ARM64, Windows Server 2025 x64 et Ubuntu 24.04 x64; onze parcours UI par runner; preuves archivées   | Valider manuellement coffre OS, intégrations natives et installations sur postes utilisateurs; aucune architecture ni paquet non testé ne sont qualifiés. |
| 1.0.0 · prévu                                                                          | Stabilisation et préparation à la diffusion                                                                                                          | Rejouer le parcours complet sur les plateformes retenues et publier les limites de support.                                                               |
| V2 envisagée                                                                           | Traitement d’enrichissement par lots, médiathèque, gestion documentaire, collections, catalogues PDF, bibliothèque logistique et plans de chargement | Réutiliser les identités, images, preuves, modèles de fiche et révisions déjà conservés.                                                                  |

**Intervention technique CI publique (hors jalon fonctionnel)** — ✅ Commit `794af01`; run public `53120463339` vert, six jobs réussis, onze parcours Electron par plateforme. Stabilisation Electron, compilation unique des parcours UI, suppression de DEP0190 et séparation CI légère / qualification manuelle. Aucun travail fonctionnel 1.0.0 n’est engagé.

## Trajectoire V1

### Acquis et jalon 0.11.0 ouvert

Le socle article et le dossier documentaire ont été publiés sur `main` avec la [recette finale 18/18](docs/recette-modele-article.md). Le [protocole isolé](docs/protocole-recette.md) consigne les résultats de développement, dont 159 tests métier, onze parcours Electron et cinq groupes de recette. Les commits `93f0c3f`, `50a4d96`, `a7f4075` et `ca81bf9` conservent la version 0.10.0. SQLite 16 fonctionne encore par catalogue. La correction 15→16 de l’impédance est acquise. Le bundle macOS reste à qualifier séparément.

**Décisions V1.** [Référentiel commun](docs/architecture-referentiel-commun.md), catalogues logiquement distincts, SQLite local par défaut, PostgreSQL premier serveur, stockage documentaire partagé, portabilité dans les deux sens et échanges CSV/XLSX/ODS. Seuls SQLite par catalogue et CSV/XLSX sont disponibles aujourd’hui parmi ces moteurs et formats. Repartir d’un référentiel vierge en préservant les anciennes bases de test. Aucune conversion historique obligatoire.

**Périmètre validé pour 0.11.0.** Les travaux restants se limitent aux étapes 1 et 2, avec conservation du schéma SQLite 16. Le nouveau référentiel commun commencera au jalon suivant, à partir de l’étape 3. Voir [l’audit](docs/audit-persistance.md) et [la fiche de travail](docs/chantier-persistance-sqlite.md). Le maintien de la compatibilité observable pendant l’extraction permettra d’attribuer séparément les régressions du futur modèle. L’implémentation reste à engager dans une session dédiée.

### Treize étapes validées avant la V1

Chaque étape livre un résultat qualifiable. Les numéros indiquent un ordre de travail et les dépendances minimales. Les parcours existants restent utilisables jusqu’à validation de leur remplacement.

| Étape et prérequis                                  | Livrable                                                                                                       | Contrôle de sortie et risque à couvrir                                                                                                       |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Frontière de persistance sur l’existant          | Sessions, lectures et commandes métier asynchrones, unité de travail SQLite et erreurs typées                  | Recherche puis fiche avec relations, échec injecté sans commit anticipé ni perte du brouillon                                                |
| 2. Contrats SQLite après 1                          | Adaptateur isolé, contrats réutilisables et mesures initiales                                                  | Suites existantes, verrou, reprise, imports atomiques, migrations et sauvegarde 16 sans régression                                           |
| 3. Nouveau référentiel SQLite après 2               | Initialisation distincte, premier catalogue, identités, dictionnaire et migrations versionnées dès la création | Création à vide, réouverture, évolution sur copies et refus du dernier retrait. Aucune modification des bases antérieures                    |
| 4. Services communs et contextuels après 3          | Révisions, double validation, affectations, familles, activation et associations contrôlées                    | Deux catalogues, une correction commune, codes indépendants, graphe sans cycle et suspension vérifiée sous concurrence                       |
| 5. Parcours utilisateur après 4                     | Espaces Référentiel et Catalogue, création et affectation, badges de portée, paramètres et menus natifs        | Fiches non affectées, changements de catalogue, brouillons et conflits entre fenêtres. Préserver FR/EN et thèmes                             |
| 6. Documents après 4, intégration avec 5            | Versions, empreintes, stockage géré, choix éditoriaux, adaptation IA et PDF                                    | Déduplication, droits et crédits, panne entre fichier et base, preuve distincte du média publiable                                           |
| 7. Connexions après 2 et 5                          | Configuration SQLite, profils, coffre système, diagnostic, séparation ouverture/initialisation/transfert       | Profil invalide ou interruption sans fuite, création ni migration implicite. N’activer le choix serveur qu’après qualification               |
| 8. PostgreSQL après 3 et 4, intégration avec 6 et 7 | Pilote évalué, adaptateur, migrations, droits, TLS, partage multiposte et instance temporaire dédiée           | Même suite de contrats, initialisation autorisée, requêtes annulées, validations concurrentes et partage indisponible                        |
| 9. Qualification croisée après 8                    | Comparaisons SQLite/PostgreSQL, puis essai réseau autorisé sur base et compte dédiés                           | Deux postes, écritures concurrentes, reconnexion après commit incertain, tri, médias et performances comparables                             |
| 10. Portabilité après 6 et 9                        | Sauvegarde globale, restauration isolée, archive de catalogue et import contrôlé                               | SQLite → PostgreSQL → SQLite et sens inverse, identifiants, preuves, droits, historiques et empreintes conservés, archives altérées refusées |
| 11. Échanges après 4, 5 et 9                        | Table commune, mapping, normalisation, aperçu, conflits, rapport, CSV/XLSX complétés et ODS                    | Dimensions et exemptions, zéros initiaux, Unicode, unités, cellules vides, formules inertes, lot périmé sans écriture partielle              |
| 12. Qualification fonctionnelle après 10 et 11      | Recette croisée et mesures sur petits et grands jeux synthétiques                                              | Comparer erreurs, temps et mémoire, conserver preuves automatisées et avis humain sur publication, langues et ergonomie                      |
| 13. Distribution après 12                           | Préparation de la V1 pour macOS, Windows et Linux                                                              | Vérifier installation, mise à niveau, isolation réelle des paquets, coffre et intégrations sur chaque cible annoncée                         |

Concevoir les tests contractuels dès la première lecture et le manifeste portable avec le modèle commun. Après 0.11.0, il est recommandé d’éprouver les contrats sur une instance PostgreSQL jetable avant de généraliser les choix SQL. Les échanges et la portabilité peuvent ensuite avancer indépendamment. La qualification serveur réelle et celle des paquets restent des contrôles distincts.

### Après V1 et exclusions

- MariaDB, MySQL et Microsoft SQL Server après V1, chacun avec son adaptateur, ses migrations et sa qualification.
- Enrichissement par lots, fournisseurs et modèles locaux ou distants configurables, profils, consultation et personnalisation des prompts et paramètres d’analyse. Stockage objet, médiathèque et publication avancées, collections, catalogues PDF multiproduits et plans de chargement différés.
- API ERP en V2/V3 pour consulter et synchroniser les données techniques validées avec des identifiants stables, des contrats versionnés et des autorisations.
- Hors périmètre permanent, gestion commerciale, stock, parc, inventaire, disponibilité, réservation, mouvements, achats, ventes, comptabilité et suivi individuel. XLS binaire exclu. Les quantités de composition, de besoin et de simulation et les capacités de conditionnement restent contextuelles.

## Historique des recettes

### Recette 0.4.0 · Étape 1 terminée

Sur macOS arm64, 96 tests métier, compilation et cinq parcours Electron réussis. Le [parcours PDF](tests/pdf-window.cjs) utilise un profil temporaire et simule le choix de destination du dialogue natif. La génération Electron et l’écriture des fichiers sont réelles. Contrôle indépendant avec pypdf et Poppler des deux A4 FR/EN de la démo X8, référence DEMO-001, révision 2, statut « À vérifier », 127 dB SPL, 8 Ω et 12 kg. Schéma 8 inchangé à cette étape.

### Recette 0.4.0 · Étape 2 terminée

Schéma 9, filtres de suivi, accès aux valeurs manquantes et image principale intégrée au brouillon PDF. Compilation, 98 tests métier et six parcours Electron réussis. Le [test image](tests/image-window.cjs) saisit 126 dB SPL et déplace la source. Après réouverture, contrôle indépendant du PDF A4 illustré et de la sortie sans image ni crédit après interdiction.

### Recette 0.4.0 · Étape 3 terminée

[Enrichissement local](docs/feuille-0.4.md#3-rechercher-et-enrichir-les-propriétés-techniques) depuis le catalogue, un extrait, un fichier délimité ou un PDF texte. Décisions et preuves par révision, schéma 9 conservé. Compilation, 100 tests métier et six parcours Electron réussis. Vérification de l’équivalence 0,008 kΩ et 8 Ω, de l’arbitrage entre 126 et 129 dB SPL, du report, du refus et de la correction. Prochaine étape, validation et production de la fiche individuelle.

### Échanges complets prévus pour la 0.5.0

**0.5.0 validée localement :** profil simple XLSX, import transactionnel complet `gear42.complete/1` en XLSX et CSV coordonné, profils fournisseur locaux versionnés et revue par champ avec acceptation, correction, refus ou report. Les tests métier et Electron couvrent la provenance, la persistance du profil après redémarrage, les réponses complexes et les limites de lecture. La recette a été exécutée sur macOS arm64. Aucun commit, tag ou publication n’a été créé. Voir l’[étape détaillée 0.5.0](docs/feuille-0.5.md).

- **Échanges.** Proposer CSV UTF-8 et XLSX en lecture et écriture. Le XLS binaire historique est exclu du périmètre 0.5.0. Détecter le type réel et refuser une extension incohérente ; ne jamais renommer un fichier pour simuler une conversion. Préserver les codes comme texte et neutraliser les formules actives.
- **Intégrité.** Prévoir un format simple par article et un format complet avec tables liées, feuilles Excel ou fichiers CSV coordonnés. Rapprocher d’abord les identités connues, puis proposer les correspondances par codes, marque et SKU. Prévisualiser créations, modifications, conflits et rejets. Une cellule vide conserve l’existant par défaut. Exiger une action explicite pour effacer. Respecter verrous, révisions et preuves, journaliser le lot et tester le retour arrière. Un export de données ne remplace pas une sauvegarde.
- **Enrichissement par lots.** Étendre la revue unitaire de la 0.4 aux profils fournisseurs et aux traitements multiples. Le niveau assisté reste le défaut. Les niveaux supérieurs exigent un choix explicite. Le contrôle humain des données de sécurité demeure obligatoire.

### Accessoires et conditionnements · 0.6.0 validée localement

La migration SQLite 10→11, les liens persistants, leur journal append-only, la préférence, la recherche depuis les deux fiches et leur publication filtrée dans le PDF sont implémentés et testés. Les jalons 0.5.0 et 0.6.0 sont validés localement ; leur clôture Git est documentée dans la [feuille détaillée 0.6.0](docs/feuille-0.6.md). Aucune publication distante n’a été effectuée.

### Ensembles, compatibilités et calcul logistique · 0.7.0 validée localement

Le schéma 13 conserve les profils de planification et leurs révisions. Les règles et avis contextualisés, décisions humaines motivées, besoins, candidats, composition imbriquée, configurations de chargement, accessoires de colis et pesées versionnées sont intégrés aux fiches. Le résolveur essaie les candidats alternatifs et borne le partage aux capacités explicitement autorisées. Le calcul multiréférence s’exécute dans un worker, traite les variantes partielles autorisées sans réutiliser leur pesée pleine, et expose minima indépendants, compromis non dominés ou recherche incomplète. Les PDF internes et publics filtrent les associations publiables selon les révisions, validations et statuts. La compilation, les 129 tests métier et les neuf parcours Electron passent sur macOS arm64 ; le détail est consigné dans la [recette 0.7.0](docs/feuille-0.7.md). La version locale est clôturée par un commit et le tag annoté `v0.7.0`, sans publication distante.

### Dette technique retenue après 0.7.0

- Vite signale que le bundle principal dépasse 500 kB minifiés. Mesurer les parcours et la distribution avant de choisir un découpage ou une optimisation ; aucun changement préventif n’est engagé.
- Les parcours Electron ont été validés sur macOS arm64 uniquement. Windows, Linux et les autres architectures restent à qualifier avant diffusion.
- Les profils logistiques décrivent les capacités courantes ; les plans logistiques persistants, simulations nommées, collections et documents coordonnés restent hors périmètre et sont reportés en V2.

### Sauvegarde et restauration catalogue · 0.8.0 validée localement

Le jalon suivant rend explicite la sauvegarde complète que le README recommande aujourd’hui de faire manuellement. Il vise un format local versionné, empreintes vérifiées, intégrité SQLite et médias inclus. La restauration s’effectuera sous un nouvel UUID de catalogue, sans écrasement. Aucun schéma ne change en 0.8 ; les sauvegardes ne sont créées et restaurées qu’après validation de leur format et de leur schéma.

Le détail d’implémentation, les critères d’acceptation, les tests de corruption et les contrôles de régression sont dans la [feuille 0.8.0](docs/feuille-0.8.md). La dette de bundle Vite et la qualification des systèmes non macOS restent suivies séparément.

### Recette locale 0.8.0 — validée

Les 131 tests métier, la compilation et les dix parcours Electron sur macOS arm64 réussissent. Les sauvegardes fictives de 1, 16 et 64 Mio prennent 7, 33 et 100 ms, avec un pic RSS supplémentaire de 7 760 à 7 776 Kio. Aucun schéma SQLite ne change ; les catalogues restaurés passent le schéma 13 et reçoivent un nouvel UUID. Prettier et `git diff --check` sont à jour. Le bundle principal Vite mesure 542 kB minifiés et reste dans la dette technique. Le paquet est en 0.8.0 ; la clôture locale est enregistrée par commit et tag annoté `v0.8.0`, sans publication distante.

### Évolution 0.9.0 — enrichissement global d’une fiche

La V1 est étendue à toute la fiche d’un article : la recherche et l’extraction couvrent toutes les propriétés techniques actives et recherchent également les autres caractéristiques explicitement documentées par le fabricant. La prévisualisation permet d’apparier une découverte à une propriété existante ou de créer une propriété texte, comparer sa valeur avec celle déjà enregistrée, puis accepter, corriger, refuser ou différer chaque proposition. Les créations de propriété, règles de nomenclature et valeurs acceptées sont enregistrées dans la transaction normale de la fiche. Les données existantes et vérifiées restent protégées par les règles métier. La migration additive 14→15 conserve les décisions 0.9 existantes et ajoute la traçabilité des découvertes et décisions. Les traitements restent individuels; le traitement par lot est reporté en V2.

### Vérifications 0.9.0 — recettes et validations terminées

Sur macOS arm64, `npm start` compile puis appelle le CLI Electron local avec le chemin absolu du projet. La copie persistante versionnée affiche Gear42; catalogue TEST, fiches et paramètres d’enrichissement sont accessibles. Les interruptions côté fournisseur restent indéterminées quant à leur facturation individuelle. Le diagnostic applicatif distingue les timeouts LangSearch (60 s) et OpenAI (90 s). `npm test` réussit avec 145 tests métier et les onze parcours Electron réussissent. Compilation, formatage des fichiers du jalon et `git diff --check` réussissent. Les recettes X8 et Yamaha DM3 sont acquises. La dernière tentative froide LA12X a réussi sous le plafond autorisé, la relance chaude a fait zéro appel fournisseur, et les décisions ont été enregistrées en R3 avec traces dans le journal. Le bundle renderer conserve un avertissement Vite au-dessus de 500 kB. La qualification multiplateforme reste planifiée en 0.10.0 et le traitement par lots en V2. Aucune publication distante.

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

Sur macOS 27.3.1 arm64 avec Node 24.24.0, npm 11.6.2 et Electron 41.10.7, la compilation et les 51 tests de `npm test` ont réussi, sans échec ni test ignoré. Les trois [parcours Electron](README.md#tests-et-qualification) ont réussi sur profils temporaires après correction du sélecteur de thème dans le test général.

- **Fiche** — Un verrou SQLite maintenu pendant les tentatives de sauvegarde laisse les révisions inchangées. Le brouillon reste disponible et s’enregistre après libération. Le redémarrage, la restauration sélective et le rapprochement multifenêtre ont également été vérifiés.
- **Catalogue et recherche** — Création, duplication, changement de famille visible dans les deux branches, archivage groupé, désarchivage, filtres, lecture exacte d’un QR et reconstruction de l’index.
- **Compatibilité** — Essai complémentaire sur des copies de catalogues fictifs créés par les adaptateurs des commits locaux `8eee3ea` et `960ab87`. Les schémas 1 et 2 migrent vers 3 avec conservation des identifiants, affectations et valeurs. Sauvegardes identiques aux bases d’origine, contrôles SQLite conformes et seconde ouverture sans nouvelle migration.

Aucun blocage observé sur ce périmètre. Aucun catalogue utilisateur utilisé.

## Recette finale locale de la 0.3.0

Sur macOS 27.3.1 arm64 avec Node 24.24.0, npm 11.6.2 et Electron 41.10.7, `npm test` réussit avec 95 tests, sans échec ni test ignoré. La compilation `npm run build` et les parcours Electron fiche, articles, recherche et Technique FR/EN passent sur des profils temporaires. Aucun catalogue utilisateur utilisé.

- Les essais SQLite couvrent la création, les migrations depuis 1 à 7, le refus de la version 9, les sauvegardes et les erreurs injectées. Un processus de test interrompu juste après le remplacement du fichier laisse le catalogue protégé. La procédure manuelle de reprise depuis la sauvegarde a été rejouée avec contrôle d’intégrité et des clés étrangères, réouverture et vérification du média.
- La [recette métier](tests/answers.cjs) vérifie les UUID, les valeurs zéro et faux, les verrous, les justificatifs partagés, les cycles, les surcharges, la validation, les filtres par ligne ou somme et la restauration ciblée après déplacement.
- Le [parcours Technique](tests/technical-window.cjs) vérifie le changement du SPL de la X8, la restitution dans l’aperçu et les KPI, le redémarrage, la consultation en anglais et la reprise d’une cellule. Le parcours général couvre la concurrence des fenêtres et le verrou SQLite.

Les contrôles complémentaires couvrent les calculs par ligne, les variantes héritées, la conversion des constantes, les branches conditionnelles et la protection des cellules dérivées. Deux propriétés insérées successivement pouvaient perdre la seconde référence dans Electron. Après correction, le parcours vérifie les filtres combinés, la somme des sorties et le SPL restauré dans la description anglaise après réouverture.

Le numéro local passe à 0.3.0. Les [limites documentées](docs/technique-0.3.md#limites-de-la-version-locale) concernent notamment les grandeurs physiques et la portée des formules. La recette couvre macOS arm64. Windows et Linux restent à vérifier. Aucun paquet publié.

## Consolidation du jalon 0.9.0

La première recette réelle X8 a produit 14 découvertes à la révision 2 avec une propriété ciblée, puis 7 à la révision 3 avec deux cibles; la relance identique à chaud a réutilisé le cache. Ces volumes ne sont pas un objectif fixe. La révision, les propriétés ciblées, les sources et la génération OpenAI changent le contexte et le résultat. Les décisions déjà enregistrées et les données du catalogue TEST sont préservées.

La consolidation ajoute les durées, compteurs de requêtes, détails de tokens retournés, modèle effectif et l’indication de cache dans l’interface. Elle reclasse les sources qui nomment le modèle et privilégie les pages de spécifications/produit/manuels; un document commun reste retenu s’il nomme explicitement le modèle. L’extraction exige que les justificatifs conservent les conditions et notes techniques, sans présenter les estimations de coût comme facturation. Une grille tarifaire mouvante n’est pas incluse en code; l’estimation UI est indisponible sans données tarifaires valides.

Les suites simulées et les résultats X8, DM3 et LA12X sont détaillés dans [la proposition d’enrichissement](docs/proposition-enrichissement-assiste.md). DM3 a validé cache, décisions et distinction Dante; son coût froid estimé de 0,008133 USD n’est pas une facturation. LA12X a utilisé une seule tentative froide gpt-6.1-terra (1 901 tokens entrants, 2 317 sortants dont 356 de raisonnement; 29,549 s; estimation standard d’environ 0,013486 USD) puis une relance à chaud sans appel fournisseur. Les décisions (correction puissance avec condition tous canaux chargés, acceptation Classe D, refus alimentation, report poids) persistent au journal R3. La première expiration LA12X reste de consommation inconnue, non imputable à partir du total agrégé OpenAI communiqué. Le démarrage Electron est corrigé : `scripts/start-electron.cjs` appelle `electron/cli.js` avec le projet absolu et, sur macOS, dirige le CLI vers une copie locale versionnée et persistante de la distribution. Les onze parcours Electron, 145 tests métier, compilation, Prettier des fichiers du jalon et `git diff --check` passent. La clôture est locale, sans publication distante. La qualification multiplateforme reste planifiée en 0.10.0 et le traitement par lots en V2.

## Identité graphique SVG

L’identité graphique SVG validée est intégrée : logo inline piloté par le
thème du catalogue et l’apparence système, favicon SVG, icône orange des
fenêtres Electron et logo adaptatif dans le README. Le PNG 512 × 512 pour
Electron est produit à partir du SVG par `scripts/render-branding-icon.cjs`,
appelé lors des tests et builds. Les anciens PNG restent
présents comme fixtures de tests image et XLSX. Les exports PDF ne dépendaient
pas des logos et conservent leur rendu actuel. Cette intégration ne change ni
la version 0.10.0 ni le schéma SQLite.

La compilation de production et les 148 tests automatisés passent. Sur macOS
27 ARM64 hors sandbox, `test:ui:all` passe les onze parcours avec Electron
45.8.3, dont les parcours PDF. Le scénario général vérifie les quatre palettes
et les captures des configurations clair/sombre et Système ont été inspectées.
Le SIGABRT macOS observé dans le sandbox correspond au blocage Launch Services
documenté dans [la qualification 0.10.0](docs/feuille-0.10.md).
