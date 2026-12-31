# Gear42

Le référentiel libre du matériel technique · Gérald Niel · GeGeWeb.42

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="resources/branding/gear42-dark.png">
  <img alt="Gear42" src="resources/branding/gear42-light.png" width="360">
</picture>

Catalogue de références techniques pour les métiers du spectacle, y compris le backline. Publication PDF prioritaire. Projet personnel indépendant.

## État du projet

**Jalons locaux** — Le jalon 0.9.0 permet d’enrichir une fiche depuis des sources fabricant, avec aperçu et décisions humaines. Les recettes réelles X8, Yamaha DM3 et L-Acoustics LA12X ont été exécutées; cache, décisions LA12X et persistance vérifiés. `npm start` compile puis transmet explicitement le chemin Gear42 au CLI Electron local. Sur macOS, il utilise une copie de développement persistante et régénérable de la distribution locale sous `~/Library/Application Support/Gear42/DevelopmentRuntime/`. Voir le [dossier technique](docs/architecture.md), les [choix fonctionnels](docs/conception.md), la [recette réelle](docs/proposition-enrichissement-assiste.md) et la [feuille de route](ROADMAP.md).

La recette locale 0.8 a validé 131 tests métier et dix parcours Electron sur macOS arm64 ; les mesures et la portée des tests sont consignées dans [la feuille 0.8](docs/feuille-0.8.md). La clôture est enregistrée localement par commit et tag annoté `v0.8.0`, sans publication distante.

**Démonstration** — Utiliser des données fictives. L’identification est persistante. Les limites des autres onglets sont précisées ci-dessous.

## Licences retenues

Code GPL-3.0-or-later, documentation et modèles CC BY-SA 4.0, dictionnaires génériques initiaux CC0-1.0. Les données utilisateur et les ressources tierces conservent leurs droits respectifs. Les textes de licence et le statut du logo restent à documenter avant diffusion.

## Démarrage local

Dans ce répertoire sur le Mac de développement, activer les outils privés pour la session du terminal puis lancer l’application.

```sh
export PATH="$PWD/.tools/node_modules/.bin:$PWD/.tools:$PATH"
npm start
```

Le script vérifie `dist/desktop/main.js`, puis transmet à Electron le chemin absolu du dépôt Gear42. Sur macOS, si le runtime sous `node_modules` se fait tuer depuis ce dossier synchronisé, le script copie la distribution locale Electron dans `~/Library/Application Support/Gear42/DevelopmentRuntime/electron-<version>` et l’exécute depuis cet emplacement persistant. Les liens internes du bundle sont réécrits en liens relatifs vers la copie, pour que les ressources Chromium comme `icudtl.dat` soient résolues dans ce runtime autonome. La copie est créée une fois par version; elle n’altère ni la configuration système, ni les catalogues, ni les identifiants chiffrés. Le binaire source reste celui de la dépendance Electron installée dans le dépôt. La copie temporaire `/private/tmp/gear42-electron-app` et `ELECTRON_OVERRIDE_DIST_PATH` ne sont plus nécessaires. Une instance Electron ouverte sans chemin de projet peut capter le lancement singleton; fermer cette instance avant `npm start` et vérifier la fenêtre « Gear42 ».

Sur une installation neuve, prévoir Node 24 et npm 11, puis exécuter `npm ci` avant `npm start`. Le dossier .tools est propre au poste et ignoré par Git.

Créer un catalogue de démonstration ou choisir un catalogue existant. Double-cliquer sur une référence puis choisir Modifier. La fiche permet de modifier la désignation, la description, l’impédance et le poids net. Enregistrer revient à la consultation. Les onglets vides sont masqués en lecture. Les données restent dans le sous-dossier catalogs du répertoire userData d’Electron. Chaque nouveau catalogue démarre en français et en thème sombre.

## Gérer les articles depuis le catalogue

Choisir une famille puis **+ Article**. Renseigner la désignation française et vérifier la famille principale. Le code suit le masque du catalogue jusqu’à une saisie manuelle. « Régénérer » réactive l’aperçu automatique. « Créer et ouvrir » attribue la référence définitive et ouvre la nouvelle fiche en brouillon dans sa propre fenêtre. Pour modifier une fiche existante, double-cliquer sur sa ligne puis choisir « Modifier ».

**Dupliquer** reprend les champs de base dans un formulaire modifiable. Choisir les données complémentaires à conserver. Les identifiants, les alias, les SKU, les références externes, les symboles, les validations et l’historique restent propres à la source. Le commentaire interne est décoché par défaut. Les traductions copiées sont à confirmer. Les usages communs restent liés et les usages locaux sont indépendants.

**Archiver** agit sur la fiche courante ou sur les lignes cochées après confirmation. Pour inverser l’opération, ouvrir « Archives », sélectionner les fiches et choisir « Désarchiver ». Les codes restent réservés.

## Échanger un catalogue en CSV

Depuis **Fichier**, choisir **Importer un CSV…**, **Importer un XLSX…**, **Exporter en CSV…** ou **Exporter en XLSX…**. Chaque action ouvre une fenêtre d’échange distincte et lance le sélecteur correspondant. **Autres formats et échanges complets…** ouvre la fenêtre complète, avec les modèles fictifs et les échanges CSV coordonnés. L’export CSV simple produit une ligne par article. Les champs textuels reçoivent une apostrophe de protection pour préserver les zéros initiaux et neutraliser les formules dans les tableurs ; Gear42 la retire à l’import.

Le profil reconnaît `code`, `name`, `family_id`, `brand_id`, `kind`, `model`, `sku`, `translation`, `impedance_ohm`, `net_kg`, puis les propriétés simples dans `property:<UUID>`, leur traduction anglaise facultative dans `property_en:<UUID>` et leur unité dans `unit:<UUID>`. Les identifiants famille, marque, propriété, option et unité doivent appartenir au catalogue visé. Un CSV séparé par point-virgule accepte les décimales à virgule non citées ; dans un fichier séparé par virgule, citer ces cellules.

L’import affiche une prévisualisation avant toute écriture. Les lignes sont rapprochées par code courant ou historique, puis par marque et SKU. Les doublons, conflits, valeurs verrouillées et rejets sont ignorés après confirmation des autres lignes valides. Les cellules vides conservent les valeurs. Chaque lot est transactionnel et vérifie les révisions ; si une ligne valide échoue, le lot entier est annulé. Les images, descriptions, relations, règles locales et propriétés répétées ou composées ne sont pas échangées.

Pour un fournisseur, choisir **Fichier fournisseur CSV**, associer les colonnes source aux en-têtes Gear42 et enregistrer le profil. Le profil v1 reste dans le stockage local de l’application, par catalogue ; les en-têtes source acceptent plusieurs alias séparés par `|`. Dans l’aperçu, décocher un champ le laisse inchangé, ou corriger sa valeur avant l’application. Les propriétés techniques importées conservent la source, la ligne, le profil et la décision dans leur preuve ; elles restent à vérifier. **Exporter toutes les tables** produit l’échange complet `gear42.complete/1` en XLSX ou en dossier CSV coordonné.

## Recherche et filtres du catalogue

Utiliser **⌘F** puis saisir un ou plusieurs débuts de mots. Chaque mot doit correspondre à la même fiche. La recherche ignore la casse et les accents latins. Elle couvre les désignations FR/EN, la marque, le modèle, la référence interne, les codes et alias, les SKU actuels et anciens et les références externes. Le code courant reste affiché. Les anciens SKU sont signalés avec leur période.

**Code-barres / QR** recherche le contenu exact, avec un format facultatif. En présence de plusieurs fiches, choisir la bonne ligne. Aucune adresse lue n’est ouverte.

**Filtres** combine la famille et ses descendants, la marque, la nature, les deux statuts, le mot-clé, la source externe et le périmètre actif ou archivé. Le classement secondaire est inclus sauf si « Famille principale uniquement » est coché. Le tri propose aussi le code, la désignation ou la référence interne. « Réinitialiser » revient à toutes les fiches non archivées. « Reconstruire l’index » recalcule les termes sans créer de révisions.

## Vérifications sur macOS arm64

- `npm test` compile TypeScript et exécute les tests métier, notamment les migrations 1→15, la sauvegarde et la restauration contrôlées, les compatibilités et arbitrages persistants, la composition et la résolution de besoins, les configurations et pesées, les calculs de chargement, les publications PDF et les échanges CSV/XLSX.
- `npm run build` compile le prototype et regroupe les ressources avec Vite.
- `npm run test:ui:pdf` vérifie l’enrichissement depuis un extrait, un PDF et un CSV, la reprise des décisions et la création des PDF A4 FR/EN sur profil temporaire.
- `npm run test:ui:enrichment` vérifie les fournisseurs simulés, le cache, la revue des propositions et leur persistance dans Electron.
- `npm run test:ui:technical` vérifie la saisie, les KPI, l’aperçu FR/EN, le redémarrage et la reprise d’une cellule sur profil temporaire.
- `npm run test:ui:search` vérifie la recherche, les filtres, la lecture exacte d’un QR et le passage aux archives dans un profil temporaire.
- `npm run test:ui:items` vérifie la gestion des articles depuis la fenêtre principale dans un profil temporaire.
- `npm run test:ui:csv` vérifie les dialogues natifs, la prévisualisation, la confirmation et l’import transactionnel dans un profil temporaire.
- `npm run test:ui:planner` vérifie la composition d’un ensemble, la persistance d’une configuration de chargement et l’enregistrement d’une pesée dans Electron.
- `npm run test:ui:backup` vérifie les dialogues de sauvegarde et de restauration ainsi que la création d’un catalogue indépendant dans Electron.
- `npm run test:ui:image` vérifie le consentement, le crédit et l’usage des illustrations dans les fiches et PDF.
- `npm run test:ui:product` vérifie les parcours de fiche produit PDF, pagination, erreurs, concurrence et revalidation.
- `npm run test:ui` reconstruit puis ouvre Electron avec un profil temporaire. Le parcours vérifié couvre deux catalogues, le filtre Enceintes, le double-clic, la modification, le passage en anglais et au thème clair, la signature et le retour au premier catalogue.

Le test graphique couvre également le brouillon partagé entre onglets, les mesures en français et anglais, la confirmation d’abandon et les onglets vides. Le test vérifie aussi le logo à roue dentée sur l’accueil, dans la barre principale et dans À propos, ainsi que son adaptation au thème système simulé.

**Compatibilité** — Les catalogues des schémas antérieurs migrent vers le schéma 15. Fermer les autres instances au préalable. Une sauvegarde complète est conservée dans un dossier voisin caché `.migration-…/backup`. Voir les [contrôles et la reprise](docs/modele-0.3.md#4-exploitation-et-recette).

## Essayer la maquette Identification

Dans une nouvelle démonstration, ouvrir la X8 puis choisir « Modifier ». Enregistrer conserve les champs d’Identification dans SQLite, y compris les classements, les références et les statuts. Annuler abandonne le brouillon. La X8 validée est un exemple réservé aux nouvelles démos. Les articles migrés arrivent en brouillon.

## Référentiels du catalogue

Depuis la fenêtre principale, ouvrir **Référentiels** pour gérer les familles, les marques, les mots-clés, les sources externes et le masque de code. Les noms français servent de repli aux libellés anglais absents. Les modifications partagées affichent les fiches concernées avant confirmation.

Le masque initial `{ref}` accepte aussi `{family}`, `{brand}` et `{model}`. Par exemple, avec les codes courts ENC et LA, `{family}-{brand}-{model}` produit `ENC-LA-X8`. Dans Identification, utiliser la flèche circulaire puis enregistrer pour appliquer le nouveau code. Un composant manquant permet toujours une saisie manuelle. Les anciens codes restent réservés. La simulation des codes-barres et QR montre le format et la valeur sans produire d’image.

## Administrer le dictionnaire technique

Dans **Référentiels → Dictionnaire**, créer un groupe puis une liste « Connecteurs ». Dans Options, ajouter « XLR 3 » et ses synonymes. Dans Propriétés, créer deux définitions de type Choix, « Entrée » et « Sortie », liées à cette même liste. La recherche porte sur les deux langues, le code et les synonymes.

Une liste est fermée par défaut. Pour permettre un ajout depuis une fiche, cocher « Autoriser l’ajout depuis la fiche ». Dans Modifier → Technique, déplier « Ajouter une option commune ». L’ajout confirmé est immédiatement partagé, même en cas d’annulation ultérieure du brouillon.

La saisie des six types est persistante. Voir les [règles de gestion et limites](docs/modele-0.3.md#5-administration-du-dictionnaire).

## Essayer les mesures et les unités

Dans **Référentiels → Dictionnaire → Unités**, choisir une grandeur ou en créer une avec son unité de référence. Ajouter une unité personnalisée avec un facteur positif et un décalage. Vérifier les coefficients avant enregistrement, car ils sont immuables.

Dans **Propriétés**, créer une définition décimale, choisir Longueur, puis déplier « Essayer la mesure ». Saisir 34 en pouces et choisir les millimètres pour obtenir 863,6 mm. Les limites s’expriment dans l’unité de référence. Les réglages de la définition sont enregistrés, les valeurs d’essai restent temporaires.

Dans **Technique → Modifier**, passer de 8 Ω à 0,008 kΩ conserve la mesure. « Corriger l’unité » réinterprète le nombre initial dans la nouvelle unité, soit 8 kΩ dans cet exemple. Cette modification nécessite un enregistrement et remet une fiche validée à vérifier. L’éditeur conserve la valeur et l’unité de saisie d’origine.

## Définir une nomenclature et reclasser un article

Dans **Référentiels → Nomenclature**, choisir une famille et une propriété. « Ajouter ou réintégrer » active la propriété. « Surcharger » modifie seulement les réglages choisis. « Hériter » rétablit le réglage de la branche parente. Vérifier les codes concernés avant d’appliquer la règle. Seule la famille principale transmet ses règles.

Dans une fiche, ouvrir **Technique → Nomenclature** et sélectionner une propriété pour lire l’origine de chaque réglage. En édition, ajouter une propriété à cette seule fiche, déroger à un réglage ou exclure la propriété. « Exceptions uniquement » permet de retrouver les valeurs hors nomenclature et les conflits.

Dans **Identification**, changer la famille principale. L’aperçu compare les états et ouvre la propriété concernée dans Technique. Cocher éventuellement l’ancienne famille pour la conserver en secondaire. Une exclusion héritée suspend un ajout local jusqu’à réintégration explicite. « Annuler » abandonne le brouillon. « Enregistrer » applique le classement et les décisions locales en une seule révision. Le code reste inchangé sauf action volontaire.

## Validation et journal de la fiche

Dans Identification, choisir « Validé » après avoir renseigné la marque et le SKU ou justifié leur absence. Compléter le poids et les dimensions de transport dans Logistique pour les articles physiques. Les immatériels sont dispensés de ces mesures. Pour un ensemble réparti, indiquer le motif. Une modification significative impose « À vérifier ». Une note interne seule conserve la validation.

Depuis chaque onglet, ouvrir **Journal · R…** pour consulter une révision, filtrer les opérations ou comparer deux états. Pour restaurer des valeurs, terminer l’édition, choisir une source antérieure et la révision actuelle, cocher les champs puis saisir un motif. La restauration crée une révision supplémentaire. En cas de conflit, **Comparer** permet de choisir les valeurs du brouillon à reprendre avant un nouvel enregistrement.

## Essayer la maquette Présentation

Créer un catalogue de démonstration et ouvrir la X8, puis choisir Modifier et Présentation. Changer la langue du contenu avec FR ou EN. Modifier la description courte française, passer en anglais et consulter le texte de référence. Une traduction peut être confirmée ou reprise indépendamment des autres.

« + Propriété » insère une valeur obligatoire ou une mention conditionnelle entre parenthèses. Vider le poids dans Logistique ou l’impédance dans Technique, puis revenir à Présentation et choisir Aperçu public. L’aperçu indique les blocages et les replis. Il ne génère aucun fichier. Les boutons ↑ et ↓ changent l’ordre des usages. Le commentaire interne est accessible en consultation et exclu de l’aperçu public.

**Enregistrement local** — SQLite conserve les descriptions FR et EN, leur mise en forme, les liens, les champs dynamiques, les états de traduction, les usages ordonnés et le commentaire interne. Modifier le français conserve la traduction existante et signale les contenus à actualiser. Le collage importe le texte brut.

Dans « Applications et usages », cocher « Commun » à l’ajout pour partager un usage dans le catalogue. Le crayon modifie l’entrée commune après confirmation des fiches concernées. Le bouton ⧉ crée une copie propre à la fiche, au même rang.

## Saisir et retrouver une valeur technique

Dans une nouvelle démo, ouvrir la X8, cliquer sur le KPI « SPL maximal », choisir Modifier et remplacer 129 par 127 dB SPL. Insérer cette propriété dans Présentation, vérifier l’aperçu puis enregistrer. Rouvrir la fiche et comparer les révisions dans le journal. Les catalogues migrés ne reçoivent pas les valeurs fictives de la démo.

Le [guide Technique](docs/technique-0.3.md) détaille les preuves, les calculs et les reprises ciblées. Son exemple de panneau de connexion relie le catalogue, les propriétés calculées par ligne, les filtres combinés et l’aperçu de la fiche produit FR/EN. Le [jalon 0.4.0](docs/feuille-0.4.md) réunit image principale, enrichissement assisté et production de la fiche PDF individuelle.

## Essayer le premier PDF interne

1. Dans une nouvelle démo fictive, ouvrir la X8 puis **Modifier → Technique → Proposer depuis un extrait**.
2. Saisir « Fournisseur fictif · page 4 » comme source et `SPL maximal : 127 dB SPL` comme extrait. Comparer à 129 dB SPL. Accepter dans le brouillon puis enregistrer la fiche.
3. En consultation, ouvrir **Vue d’ensemble → PDF interne · Brouillon**. Vérifier le numéro de révision, choisir FR ou EN puis **Enregistrer le PDF interne**. Choisir un emplacement hors du dépôt.

L’extrait et les notes privées restent hors du PDF. Pour comparer plusieurs sources, suivre le [parcours d’enrichissement](#comparer-des-mesures-fournisseur).

Le PDF interne porte toujours la mention « Brouillon ». L’aperçu de Présentation reste indépendant de l’export.

## Publier une fiche produit PDF

Dans **Vue d’ensemble → Fiche produit PDF**, choisir FR ou EN et un modèle A4. La synthèse reprend l’identité, la description courte et jusqu’à quatre indicateurs. La fiche détaillée ajoute le descriptif, les usages et le tableau technique paginé. Une image autorisée peut être facultative, obligatoire ou exclue.

1. Lire le bilan de complétude et les contrôles de valeurs. Une propriété attendue absente réduit la complétude. Une propriété obligatoire absente bloque la publication. Utiliser **Corriger** pour rejoindre la rubrique concernée.
2. Après enrichissement, vérifier les valeurs et les preuves dans **Technique**. Enregistrer, puis choisir **Identification → Statuts et archivage → Validé**. Un article archivé ou en attente de validation reste exclu.
3. Pour une sortie anglaise, le mode standard liste les replis français et demande confirmation. Le mode strict exige les traductions des contenus imprimés. Une traduction périmée est écartée. La démo X8 permet de tester le repli de la désignation.
4. Contrôler l’aperçu puis **Enregistrer la fiche publique**. Si la révision a changé, rouvrir la fiche et vérifier la nouvelle version. Le fichier est créé localement. Aucune diffusion en ligne.

**Dernières générations PDF** affiche les vingt dernières tentatives publiques et internes de cet article. Le parcours `npm run test:ui:product` vérifie les deux langues, la pagination, les erreurs, la concurrence et la revalidation sur des données fictives.

## Comparer des mesures fournisseur

Dans **Modifier → Technique → Proposer depuis un extrait**, vérifier la marque, le modèle et le SKU. « Chercher dans le catalogue » recherche les autres fiches validées et non archivées de même marque et modèle, avec le même SKU, y compris si les deux SKU sont vides.

1. Indiquer une source fictive A et coller sur deux lignes `Impédance : 0,008 kΩ` et `SPL maximal : 126 dB SPL`. La première valeur équivaut à 8 Ω. La saisie originale est conservée si elle est acceptée.
2. Choisir **Comparer avec une autre source** puis saisir une source B et `SPL maximal : 129 dB SPL`. Examiner les deux extraits. Motiver le choix avant de l’accepter. Pour corriger une proposition, saisir la mesure avec son unité et justifier la correction.
3. Refuser ou différer les autres valeurs puis enregistrer la fiche. Une proposition différée réapparaît dans l’assistant si elle est toujours applicable. Le journal conserve les décisions. Une valeur acceptée reste à vérifier. Les verrous restent actifs. Annuler la modification abandonne les décisions du brouillon.

**Lire un fichier fournisseur** accepte les PDF texte avec choix de page et les fichiers UTF-8 TXT, CSV ou TSV simples. Exemple de ligne sans guillemets, `X8;SPL maximal;126;dB SPL`. Utiliser un libellé FR/EN, un alias ou un code et le symbole exact de l’unité. La confiance affichée indique la qualité du rapprochement avec le dictionnaire, 2/3 pour un nom ou code et 1/3 pour un alias. Elle ne juge pas la fiabilité du fournisseur.

L’analyse se limite aux 500 premières lignes de la page ou de l’extrait. Elle traite les mesures numériques simples, impédance comprise, hors poids net, calculs et occurrences multiples. Vérifier les en-têtes et isoler le bon modèle et le bon mode avant de coller des tableaux complexes. Les connecteurs composés restent à saisir manuellement. Sans couche texte, utiliser un extrait saisi ou collé. Aucun envoi distant.

## Compléter le catalogue et illustrer la fiche

Dans **Filtres → À traiter**, « Sans image » inclut les originaux indisponibles. « À vérifier » cible les fiches en attente de validation. Avec « À enrichir », ouvrir un résultat pour saisir la première propriété obligatoire ou attendue manquante, puis les valeurs à corriger. Une fiche déjà en modification conserve son brouillon.

Dans **Modifier → Identification**, choisir un JPEG ou PNG local (16 Mio et 48 mégapixels maximum). Vérifier la source, saisir le crédit et préciser la diffusion. Enregistrer copie l’original dans le catalogue. Le fichier choisi peut ensuite être déplacé. Une modification d’image sur une fiche validée la remet à vérifier. Le journal permet de restaurer l’image et ses droits ensemble. Vérifier les droits après une restauration. Pour sauvegarder un catalogue, choisir **Sauvegarder** dans la fenêtre principale et sélectionner un dossier de destination. Gear42 crée un dossier autonome contenant SQLite, `media/` et un manifeste avec empreintes SHA-256. **Restaurer une copie** vérifie le manifeste, l’intégrité SQLite et les fichiers, puis ajoute un catalogue distinct sans remplacer l’original. Les catalogues anciens sont migrés avant sauvegarde ; les sauvegardes de schéma futur sont refusées. La copie manuelle du catalogue entier reste possible après fermeture de Gear42.

Seule l’option « Diffusion autorisée » permet l’illustration dans l’aperçu public et le PDF interne. Le crédit accompagne l’image. Le modèle facultatif omet les images indisponibles ou sans autorisation. Le modèle obligatoire bloque alors la génération. « Sans illustration » exclut toujours la photo. Les visuels de la maquette Médias restent indépendants. Le parcours `npm run test:ui:image` emploie une copie du logo comme fichier de test.

## Essayer la maquette Logistique

Ouvrir la X8 puis Logistique. Comparer les résultats pour huit et sept unités. Dans Modifier, essayer un autre conditionnement principal, les cotes de transport, la valeur unitaire et la rubrique Origine et douane. Solo et Quad sont des exemples fictifs.

Pour simuler une licence, ouvrir le second article de démonstration puis Modifier et choisir Immatériel dans Identification. Dans Logistique, saisir une valeur et sélectionner la X8 comme article associé. Pour une nouvelle validation, renseigner marque et SKU ou leurs motifs de dispense.

Dans cet onglet, la nature, le poids, les dimensions de transport, les profils de chargement, les lignes de contenu, la tare, les limites, le statut de confirmation et les pesées liées à une révision sont conservés dans SQLite. Les comparaisons multiréférences restent des simulations temporaires. Une pesée contradictoire ou ancienne est suspendue ; un poids manquant reste inconnu. La devise par défaut est EUR. Aucune conversion ni production de carnet ATA. Voir le [périmètre détaillé](docs/fiche-logistique.md) et la [recette 0.7](docs/feuille-0.7.md).

## Associations persistantes

Les liens d’accessoires et de conditionnements sont enregistrés dans le catalogue SQLite avec leurs révisions et leur historique. Pour les essayer, créez d’abord un article de type Accessoire ou Conditionnement, puis ouvrez un article Matériel, choisissez Associations → Modifier → « + Association », recherchez l’article par code ou nom et enregistrez. Le lien apparaît aussi depuis sa fiche cible. La capacité et le conditionnement préféré se règlent sur le lien. Une relation n’est incluse dans une fiche PDF que si sa publication est activée et les deux articles validés et actifs. Les anciennes caisses `BOX-*` ne sont pas reprises comme articles.

## Compatibilité, besoins et ensembles

Dans **Compatibilité**, choisir une autre fiche et examiner les critères sur les mêmes occurrences. Enregistrer un avis contextualisé avec domaine, usage, mode, critères réutilisables, sources, arbitrage motivé et autorisation éventuelle de publication. Les valeurs modifiées rendent l’avis à réexaminer. Une exclusion de sécurité bloque la recommandation et une décision humaine ne peut pas effacer l’échec d’un critère requis.

Dans **Besoins / Composition**, décrire les articles inclus dans un ensemble et ses besoins d’usage, leurs quantités et candidats admis. La résolution déplie les ensembles imbriqués, essaie les candidats alternatifs et signale les quantités couvertes, partielles ou à préciser. Le partage d’une capacité entre besoins s’active explicitement. Les boucles de composition sont refusées. Ces éléments sont versionnés avec l’article et filtrés par statut et autorisation lors d’une publication.

## Comparer deux fiches et essayer Médias et documents

Double-cliquer sur la X8 puis sur une autre référence dans le catalogue. Chaque fiche occupe sa propre fenêtre redimensionnable. Ouvrir deux fois le même article ramène sa fenêtre existante au premier plan. Utiliser « Fenêtre → Afficher le catalogue » ou ⇧⌘K sur macOS. Un changement de catalogue laisse chaque fiche attachée à son catalogue d’origine.

Sur la X8, choisir Documentation. Ouvrir une vignette ou le manuel, puis revenir avec Échap. Essayer les alertes, les chapitres et la simulation d’accès limité. Choisir Modifier, changer l’étoile, ouvrir le détail avec « + », changer une légende et ajouter le guide de montage. Enregistrer et rouvrir la fiche pendant la même session. Sur une référence sans ressource, passer directement par Modifier puis Médias et documents.

Les médias sont fictifs et restent en mémoire jusqu’à la fermeture de Gear42. Les fichiers, les droits et la lecture sont simulés. Voir le [périmètre exact de la maquette](docs/fiche-medias.md).
