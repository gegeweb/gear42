# Trajectoire de Gear42

- 0.1.0 — Electron, React, TypeScript, SQLite, migrations, catalogues indépendants, FR/EN, navigation trois volets, thème sombre, menu natif, À propos et démonstration.
- 0.2.0 — Articles, familles, recherche, consultation, édition, historique et définition du format rédactionnel avec références de propriétés.
- [0.3.0 — Dictionnaire technique et gestion des propriétés](docs/feuille-0.3.md) — Ordre validé. [Schémas 4 à 8](docs/modele-0.3.md) et [étapes 5 à 10 vérifiées en local](docs/technique-0.3.md).

## Priorités retenues à partir de la 0.3.0

**0.4.0 validée localement** — Voir la [recette consolidée](docs/feuille-0.4.md). Version et schéma SQLite 10. Le jalon n’est pas préparé pour diffusion.

**Livrer ensemble l’enrichissement assisté et la génération de fiches produit PDF.** L’utilisateur doit pouvoir gérer ses références, retrouver un équipement, compléter ses caractéristiques à partir de sources identifiées, vérifier les données et publier la fiche avec son image principale. La gestion d’une image par article est prioritaire même sans médiathèque.

Le report des catalogues PDF multiproduits, des collections et des plans de chargement est validé. La médiathèque complète et la gestion documentaire peuvent également attendre la V2. Ces reports ne concernent ni la base articles, ni les échanges de catalogues, ni les preuves attachées aux valeurs.

### Ordre de livraison validé

La 0.3.0 fournit déjà le dictionnaire, les sources et l’aperçu FR/EN nécessaires à une première fiche.

| Jalon                        | Résultat pour l’utilisateur                                                                                        | Recette décisive                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| [0.4.0](docs/feuille-0.4.md) | Base article, CSV simple dans les deux sens, image principale, enrichissement assisté et fiche PDF A4 individuelle | Importer une référence, examiner une proposition sourcée, valider, rouvrir et générer un vrai PDF conforme aux données enregistrées. |
| [0.5.0](docs/feuille-0.5.md) | ✅ Validée localement — échanges complets CSV/XLSX, profils fournisseurs et revue par lots supervisée              | Réimporter réponses complexes, traductions et références d’images sans doublon ni effacement implicite.                              |
| [0.6.0](docs/feuille-0.6.md) | ✅ Validée localement — [Accessoires et conditionnements](docs/associations-logistique.md), dont les flight-cases  | Retrouver accessoires, caisses et capacités depuis les deux articles et sélectionner les relations publiables sur la fiche.          |
| [0.7.0](docs/feuille-0.7.md) | ✅ Validée localement — ensembles, compatibilités persistantes et calculateur logistique                           | Résoudre les besoins et comparer des chargements enregistrés avec restitution filtrée dans les fiches et PDF.                        |
| [0.8.0](docs/feuille-0.8.md) | ✅ Validée localement — sauvegarde catalogue vérifiable et restauration non destructive                            | Restaurer une sauvegarde contrôlée comme nouveau catalogue sans remplacer l’original.                                                |
| 0.9.0 · prévu                | Qualification multiplateforme et performances mesurées                                                             | Rejouer les parcours et mesures sur chaque système cible avant stabilisation.                                                        |
| 1.0.0 · prévu                | Stabilisation et préparation à la diffusion                                                                        | Rejouer le parcours complet sur les plateformes retenues et publier les limites de support.                                          |
| V2 envisagée                 | Médiathèque, gestion documentaire, collections, catalogues PDF, bibliothèque logistique et plans de chargement     | Réutiliser les identités, images, preuves, modèles de fiche et révisions déjà conservés.                                             |

### Recette 0.4.0 · Étape 1 terminée

Sur macOS arm64, 96 tests métier, compilation et cinq parcours Electron réussis. Le [parcours PDF](tests/pdf-window.cjs) utilise un profil temporaire et simule le choix de destination du dialogue natif. La génération Electron et l’écriture des fichiers sont réelles. Contrôle indépendant avec pypdf et Poppler des deux A4 FR/EN de la démo X8, référence DEMO-001, révision 2, statut « À vérifier », 127 dB SPL, 8 Ω et 12 kg. Schéma 8 inchangé à cette étape.

### Recette 0.4.0 · Étape 2 terminée

Schéma 9, filtres de suivi, accès aux valeurs manquantes et image principale intégrée au brouillon PDF. Compilation, 98 tests métier et six parcours Electron réussis. Le [test image](tests/image-window.cjs) saisit 126 dB SPL et déplace la source. Après réouverture, contrôle indépendant du PDF A4 illustré et de la sortie sans image ni crédit après interdiction.

### Recette 0.4.0 · Étape 3 terminée

[Enrichissement local](README.md#comparer-des-mesures-fournisseur) depuis le catalogue, un extrait, un fichier délimité ou un PDF texte. Décisions et preuves par révision, schéma 9 conservé. Compilation, 100 tests métier et six parcours Electron réussis. Vérification de l’équivalence 0,008 kΩ et 8 Ω, de l’arbitrage entre 126 et 129 dB SPL, du report, du refus et de la correction. Prochaine étape, validation et production de la fiche individuelle.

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

Sur macOS 27.3.1 arm64 avec Node 24.24.0, npm 11.6.2 et Electron 41.10.7, la compilation et les 51 tests de `npm test` ont réussi, sans échec ni test ignoré. Les trois [parcours Electron](README.md#vérifications-sur-macos-arm64) ont réussi sur profils temporaires après correction du sélecteur de thème dans le test général.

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
