# Synthèse des décisions · 29 décembre 2026

## Produit et architecture

Gear42, org.gegeweb.gear42. Application de bureau Electron, TypeScript, React, Vite et SQLite. Cibles macOS, Windows, Linux. Prévoir SQL Server et MariaDB via adaptateurs. Séparer moteur principal et sources de synchronisation. Catalogues indépendants avec base, médiathèque et préférences propres. Pas de gestion de parc initiale. Un article représente une référence, jamais un exemplaire physique.

## Identité et interface

Logo original à roue dentée 42, orange et ivoire en mode sombre, bleu en mode clair. Le mode système suit l’apparence de macOS. La variante vintage a été retirée de l’arborescence active; elle demeure dans l’historique Git conservé. Signature exacte dans À propos : « Gear42 — Don't PIMic! ». Thème sombre par défaut, clair et système disponibles. Fond #121212, travail #1B1B1B, panneaux #242424, champs #2D2D2D, texte #F5F5F5, secondaire #B8B8B8, orange #F58232 et sélection #422D20. Boutons orange à texte sombre. Internationalisation FR et EN de l’interface et des propriétés.

Fenêtre principale à trois volets redimensionnables et masquables. Familles et collections à gauche, liste ou vignettes au centre, inspecteur à droite. Recherche, filtres, tri, sélection multiple et publication. Double-clic pour consulter. Une fenêtre indépendante par article et catalogue, en lecture puis édition explicite avec maintien du contexte, en-tête et actions fixes. Masquer les rubriques vides en consultation. Signaler les modifications non enregistrées. Les maquettes HTML antérieures restent dans la conversation d’origine.

- Lecture : Vue d’ensemble, Technique, Logistique, Associations, Documentation.
- Édition : Identification, Présentation, Technique, Logistique, Associations, Médias et documents.

## Articles

Les identifiants techniques sont des UUID sans préfixe métier. Les codes DEMO-001 et DEMO-002 illustrent les codes article de la démonstration.

Marque, modèle, désignation et référence fabricant (SKU) sont distincts. La désignation est obligatoire dans la langue de référence du catalogue. Les traductions sont facultatives. En l’absence de traduction dans la langue demandée, utiliser la désignation de référence. Le titre automatique associe marque et modèle, ou affiche le modèle seul sans marque. En l’absence de modèle, il reprend la désignation seule.

L’UUID technique reste stable. Chaque catalogue attribue automatiquement une référence interne séquentielle, unique et immuable. Le code article, unique dans le catalogue, est généré automatiquement selon un masque configurable au niveau du catalogue. Il reste modifiable manuellement avec historique des changements.

Les marques et les familles disposent de codes courts configurables, utilisables dans les masques de génération. Pour un article existant, la régénération du code est toujours volontaire. Chaque ancien code reste un alias de recherche réservé à son article dans le catalogue, même après archivage.

Le SKU fabricant principal est requis à la validation sauf exception motivée. Plusieurs références fabricant alternatives sont possibles. Les anciens SKU restent consultables dans l’historique et utilisables pour retrouver l’article. Le SKU est unique par marque sauf exception. Les références fournisseurs relèvent des références externes multiples et restent distinctes des références fabricant.

Chaque catalogue centralise ses sources externes. Un article peut avoir plusieurs références auprès d’une même source. Chaque référence peut comporter une URL et un commentaire interne facultatifs. Déclarer une référence obsolète conserve sa valeur, sa source et ses informations associées.

La marque est requise à la validation sauf exception motivée. Chaque catalogue dispose d’un référentiel multilingue de mots-clés commun à tous ses articles. Les mots-clés publics peuvent figurer dans les publications publiques. Les mots-clés internes en sont exclus dans toutes les langues. Les nouveaux catalogues proposent par défaut « Générique » et « Fabrication interne ».

La fiche commence en Brouillon. Les autres statuts internes sont « À vérifier » et « Validé ». La validation est volontaire et indépendante du taux de complétude. Toute modification significative enregistrée sur une fiche validée la fait automatiquement repasser au statut « À vérifier ». Conserver la date de la dernière validation dans l’historique.

Le statut commercial fabricant est indépendant du statut interne. Les valeurs sont Non renseigné, Annoncé, Commercialisé, Fin de vie et Arrêté. L’archivage est indépendant des deux statuts et réversible. Il préserve les données, les liens et l’historique. Les articles archivés restent accessibles par filtre et sont masqués par défaut.

Duplication sélective, archivage prioritaire, commentaires internes exclus des publications publiques. Les codes-barres et QR codes sont facultatifs. Une fiche peut réunir des codes existants et des codes générés par Gear42. Par défaut, Gear42 encode la référence interne immuable de l’article. Un changement du code article ne modifie donc pas les étiquettes générées avec cette valeur.

Familles par parent_id nullable, racine au niveau 1, sans limite métier, cycles interdits. L’article hérite exclusivement des règles de sa famille principale et de ses ancêtres. Les familles secondaires servent uniquement au classement et à la navigation. Elles ne modifient ni les propriétés, ni les unités, ni les exigences de complétude, ni les KPI. Une propriété complémentaire peut être ajoutée directement à un article sans modifier les familles ni les autres articles. Backline possible dans cette arborescence. Dictionnaire multilingue et typé, valeurs simples, listes partagées, plages, propriétés multiples, composées répétables et calculées. Groupes, unités et conversions. Héritage avec surcharges partielles, exclusions et ajouts directs à un article. Conserver les valeurs hors nomenclature. KPI configurables par famille et article. Obligatoire, attendu, facultatif et sans objet. Distinguer zéro, faux et donnée absente. Complétude et validation distinctes.

## Relations et logistique

Matériel, conditionnement et ensemble sont des articles. Associations PACKAGED_IN, HAS_ACCESSORY, REQUIRES, COMPATIBLE_WITH, COMPOSED_OF, REPLACES, ALTERNATIVE_TO et VARIANT_OF. Inverse déduit. Compatibilité et alternative symétriques. Variantes à parent unique, ensembles imbriqués sans cycle, poids calculé avec surcharge manuelle. Groupes de dépendances alternatives.

Largeur × hauteur × profondeur en mm à la saisie et au stockage, cm en présentation pour les flight-cases. Poids net et brut en kg. Capacité entière positive portée par l’association. Configurations mixtes multiples avec quantités. Conserver poids brut calculé et mesuré, priorité au mesuré. Calculateur avec arrondi du nombre de colis au supérieur et mention des colis partiels. Les données absentes ne valent pas zéro.

Exemple fourni X8, L-Acoustics, DEMO-001, 250 × 424 × 264 mm, 12 kg, 8 Ω, 129 dB, 100°, retour 35°, 60 Hz à 20 kHz. FLY/X8X2+LYRES contient 2 X8, 56,5 kg chargé, volume 0,2304 m³. Ordre des cotes du colis 60 × 64 × 60 cm à confirmer. Test pour 8 X8 : 4 colis, 226 kg bruts, 96 kg nets, 0,9216 m³.

## Ressources, enrichissement et publication

Deux modes de publication multilingue sont prévus. En mode standard par défaut, toute traduction absente, en cours ou à actualiser donne lieu à un repli vers la langue de référence après rapport et confirmation. En mode strict, ces mêmes états bloquent le document concerné. Le contrôle porte uniquement sur les contenus effectivement publiés. Voir la [fiche Présentation](presentation.md).

Seules les fiches validées et non archivées peuvent figurer dans une publication publique. Chaque champ dynamique affiché est obligatoire par défaut. Une valeur manquante bloque la publication publique concernée. Un bloc conditionnel facultatif est omis si sa propriété de contrôle est absente. Zéro et faux sont des valeurs présentes. La prévisualisation et les documents internes restent accessibles avec signalement des champs obligatoires manquants. Les documents internes peuvent inclure toutes les fiches, y compris les brouillons, les fiches à vérifier et les fiches archivées. La [grille des modifications significatives](identification.md#modifications-significatives--grille-validée) détermine quand une nouvelle validation est nécessaire.

**Priorité de livraison validée.** Réunir enrichissement assisté, validation des données techniques, image principale et fiche PDF individuelle dans le premier parcours publiable. Les catalogues PDF, collections et plans de chargement sont différés. La médiathèque et la gestion documentaire complète peuvent suivre en V2. Le [calendrier validé](../ROADMAP.md) regroupe accessoires et conditionnements en 0.6.0, puis ensembles, compatibilités et calculateur en 0.7.0.

Médiathèque partagée entre articles d’un même catalogue, ressources gérées, référencées ou distantes. Originaux préservés, miniatures, versions, droits, crédits, langues, dédoublonnage par empreinte. Prévoir import CSV et XLSX par profils avec simulation et contrôle des conflits. Préserver les données existantes face aux cellules vides par défaut.

Enrichissement local possible, OCR, IA optionnelle locale ou distante, sources et justificatifs par valeur, synonymes, normalisation et comparaison. Niveau 1 assisté par défaut, niveaux 2 et 3 sur choix explicite pour les lots. Verrous respectés, conflits signalés, validation humaine des données de sécurité. Historique et restauration tenant compte des modifications ultérieures.

PDF prioritaire avec prévisualisation et modèles fournis, fiche A4 individuelle et catalogue de deux produits par page envisagés. PowerPoint optionnel, éditeur graphique ultérieur. Charte des documents indépendante du thème de l’application.

## Architecture et persistance

Les décisions ci-dessus restent la référence. Le [dossier technique](architecture.md) décrit leur traduction proposée, le périmètre du prototype et les extensions à valider.

## Proposition visuelle · Fiche article 0.2

L’en-tête fixe indique la famille, le titre automatique et le mode actif. La vue d’ensemble présente l’identification et les mesures disponibles côte à côte, puis la description si elle existe. Les champs numériques affichent leur unité à droite. Le pied de fenêtre conserve les actions et signale les erreurs ou les modifications en attente. Seul le contenu défile verticalement. Les flèches gauche et droite changent d’onglet lorsque la barre d’onglets a le focus.

Le test Electron vérifie à 760 × 560 et 900 × 560 que les six onglets tiennent sans défilement horizontal en français et en anglais, et que les actions restent dans la fenêtre. La variable facultative GEAR42_PREVIEW permet de choisir un dossier de captures hors du dépôt pour ce test.

## Contenu des onglets · 0.2

La présentation générale est conservée dans une fenêtre article non modale. Cette décision remplace les anciennes mentions de modale article dans le dossier. La maquette interactive de l’onglet Identification est validée. La [fiche Identification](identification.md) détaille les champs, les règles de saisie et les arbitrages ouverts.

La maquette interactive de l’onglet [Présentation](presentation.md) est validée. Elle comprend une description courte, une description détaillée, une rubrique structurée « Applications et usages » multilingue et exploitable dans les publications, ainsi qu’un commentaire interne exclu des publications publiques.

Chaque article ordonne librement ses applications et usages, issus du référentiel multilingue commun au catalogue ou personnalisés pour cet article. Toute modification enregistrée de la liste est significative, y compris une modification de l’ordre seul.

La description courte est en texte simple avec une longueur indicative de 250 caractères. La description détaillée utilise un éditeur enrichi limité et le commentaire interne un éditeur enrichi simplifié. Le format de stockage prévoit dès la 0.2 les champs dynamiques liés aux propriétés techniques. Leur insertion et leur résolution sont prévues en 0.3.

Chaque traduction est suivie par contenu et par langue cible avec quatre états — Absente, En cours, À actualiser et À jour. Une modification effective enregistrée du texte de référence fait automatiquement passer les traductions existantes de ce contenu à « À actualiser », sans écraser les textes ni affecter les autres contenus.

L’organisation de l’onglet [Technique](technique.md) en groupes repliables est validée. En consultation, masquer les propriétés et groupes vides. En édition, afficher tous les groupes applicables et déplier ceux qui contiennent des valeurs ou des propriétés obligatoires manquantes. Conserver les choix entre onglets, proposer les deux commandes globales et déplier les groupes correspondant à une recherche. Les six types du [dictionnaire](dictionnaire.md) sont validés — texte, entier, décimal, booléen, choix dans une liste et propriété composée. Selon le type, une propriété peut représenter une valeur ou une plage, accepter plusieurs occurrences, former un composé répétable, être saisie ou calculée, utiliser des unités convertibles ou proposer des traductions textuelles. Les [huit principes de gestion des unités](unites.md) sont validés, notamment la création d’unités personnalisées par catalogue et la protection des facteurs normalisés fournis. Les [neuf principes de comparaison et de tolérance](comparaisons.md) sont validés.

Les dix principes de gestion des [listes de valeurs partagées](listes-et-occurrences.md) sont validés. Les douze principes relatifs aux propriétés multiples et composées répétables sont également validés pour la version 0.3. Les dix [principes d’héritage et de reclassement](heritage.md) sont validés. Les douze principes de [calcul et de surcharge manuelle](calculs.md) sont validés. Les douze principes relatifs aux [KPI, à la complétude et à la validation technique](indicateurs.md) sont validés. Les douze principes de [provenance, vérification et verrouillage](provenance.md) sont validés. Les douze principes de [gestion des révisions et de restauration sélective](historique.md) sont validés.

La maquette interactive de l’onglet [Technique](technique.md) est validée pour le prototype 0.2. Les huit principes d’[organisation de l’onglet Logistique](logistique.md) sont validés. Un conditionnement principal sert par défaut aux calculs. Comparer les volumes et poids bruts extrêmes des solutions disponibles. Les douze principes de gestion des caractéristiques physiques, du conditionnement principal et de comparaison des solutions sont validés. Les douze [règles de chargement et de pesée](chargements.md) sont validées. Les douze principes du [calculateur multiréférence](calculateur.md) sont validés. Les douze principes de [gestion des simulations, plans et documents de colisage](colisage.md) sont validés. Les huit principes de [navigation logistique](navigation-logistique.md) sont validés. Les huit [principes du socle commun et de présentation de Logistique](fiche-logistique.md) sont validés. Une licence logicielle peut être un accessoire immatériel sans caractéristiques physiques. Toute référence peut recevoir une valeur unitaire dont la devise par défaut est l’euro.

La maquette interactive de l’onglet [Logistique](fiche-logistique.md) est validée pour le prototype 0.2. Les huit principes d’[organisation de l’onglet Associations](associations.md) sont validés. Les douze principes de [gestion des accessoires, dépendances et équipements partagés](dependances.md) sont validés. Les douze principes de [compatibilité technique](compatibilites.md) sont validés. Les douze principes de [composition et de valorisation des ensembles](ensembles.md) sont validés. Les douze principes de [gestion des variantes, alternatives et remplacements](variantes.md) sont validés. Les douze principes de [gestion et de présentation des associations](gestion-associations.md) sont validés. La maquette interactive Associations 0.2 est validée. Les huit principes d’[organisation de Médias et documents](medias-documents.md) sont validés. Les douze principes de gestion des [photos et illustrations](photos-illustrations.md) sont validés. Les douze principes de gestion des [documents techniques](documents-techniques.md) sont validés. Les douze principes de gestion des [plans et fichiers techniques](fichiers-techniques.md) sont validés. Les douze principes de gestion des [ressources audio et vidéo](audio-video.md) sont validés. Les douze principes de gestion des [logiciels et micrologiciels](logiciels-micrologiciels.md) sont validés. Les douze principes de gestion des [justificatifs et documents internes](justificatifs.md) sont validés. Les douze [règles communes de la médiathèque](mediatheque.md) sont validées. Les huit principes de [navigation dans la médiathèque](navigation-mediatheque.md) sont validés. Les huit principes de [présentation de l’onglet Médias et documents](fiche-medias.md) sont validés. La maquette Médias et documents et les fenêtres indépendantes sont validées. Voir la [revue de la fiche article](revue-0.2.md).
