# Synthèse des décisions · 29 décembre 2026

## Produit et architecture

Gear42, org.gegeweb.gear42. Application de bureau Electron, TypeScript, React, Vite et SQLite. Cibles macOS, Windows, Linux. Prévoir SQL Server et MariaDB via adaptateurs. Séparer moteur principal et sources de synchronisation. Catalogues indépendants avec base, médiathèque et préférences propres. Pas de gestion de parc initiale. Un article représente une référence, jamais un exemplaire physique.

## Identité et interface

Logo vintage sur tête de basse, typographie ivoire et orange, roue 42. Signature exacte dans À propos : « Gear42 — Don't PIMic! ». Thème sombre par défaut, clair et système disponibles. Fond #121212, travail #1B1B1B, panneaux #242424, champs #2D2D2D, texte #F5F5F5, secondaire #B8B8B8, orange #F58232 et sélection #422D20. Boutons orange à texte sombre. Internationalisation FR et EN de l’interface et des propriétés.

Fenêtre principale à trois volets redimensionnables et masquables. Familles et collections à gauche, liste ou vignettes au centre, inspecteur à droite. Recherche, filtres, tri, sélection multiple et publication. Double-clic pour consulter. Même modale en lecture puis édition explicite avec maintien du contexte, en-tête et actions fixes. Masquer les rubriques vides en consultation. Signaler les modifications non enregistrées. Les maquettes HTML antérieures restent dans la conversation d’origine.
- Lecture : Vue d’ensemble, Technique, Logistique, Associations, Documentation.
- Édition : Identification, Présentation, Technique, Logistique, Associations, Médias et documents.

## Articles

Les identifiants techniques sont des UUID sans préfixe métier. Les codes DEMO-001 et DEMO-002 illustrent les codes article de la démonstration.

UUID stable, référence interne générée configurable, code unique modifiable avec historique, SKU unique par marque sauf exceptions, références externes multiples. Marque facultative, mots-clés Générique et Fabrication interne. Statut interne indépendant du statut commercial fabricant, duplication sélective, archivage prioritaire, commentaires internes exclus des publications publiques. Codes-barres et QR facultatifs.

Familles par parent_id nullable, racine au niveau 1, sans limite métier, cycles interdits. Une famille principale pour l’héritage et classifications secondaires possibles. Backline possible dans cette arborescence. Dictionnaire multilingue et typé, valeurs simples, listes partagées, plages, propriétés multiples, composées répétables et calculées. Groupes, unités et conversions. Héritage avec surcharges partielles, exclusions et ajouts directs à un article. Conserver les valeurs hors nomenclature. KPI configurables par famille et article. Obligatoire, attendu, facultatif et sans objet. Distinguer zéro, faux et donnée absente. Complétude et validation distinctes.

## Relations et logistique

Matériel, conditionnement et ensemble sont des articles. Associations PACKAGED_IN, HAS_ACCESSORY, REQUIRES, COMPATIBLE_WITH, COMPOSED_OF, REPLACES, ALTERNATIVE_TO et VARIANT_OF. Inverse déduit. Compatibilité et alternative symétriques. Variantes à parent unique, ensembles imbriqués sans cycle, poids calculé avec surcharge manuelle. Groupes de dépendances alternatives.

Largeur × hauteur × profondeur en mm à la saisie et au stockage, cm en présentation pour les flight-cases. Poids net et brut en kg. Capacité entière positive portée par l’association. Configurations mixtes multiples avec quantités. Conserver poids brut calculé et mesuré, priorité au mesuré. Calculateur avec arrondi du nombre de colis au supérieur et mention des colis partiels. Les données absentes ne valent pas zéro.

Exemple fourni X8, L-Acoustics, DEMO-001, 250 × 424 × 264 mm, 12 kg, 8 Ω, 129 dB, 100°, retour 35°, 60 Hz à 20 kHz. FLY/X8X2+LYRES contient 2 X8, 56,5 kg chargé, volume 0,2304 m³. Ordre des cotes du colis 60 × 64 × 60 cm à confirmer. Test pour 8 X8 : 4 colis, 226 kg bruts, 96 kg nets, 0,9216 m³.

## Ressources, enrichissement et publication

Médiathèque partagée entre articles d’un même catalogue, ressources gérées, référencées ou distantes. Originaux préservés, miniatures, versions, droits, crédits, langues, dédoublonnage par empreinte. Prévoir import CSV et XLSX par profils avec simulation et contrôle des conflits. Préserver les données existantes face aux cellules vides par défaut.

Enrichissement local possible, OCR, IA optionnelle locale ou distante, sources et justificatifs par valeur, synonymes, normalisation et comparaison. Niveau 1 assisté par défaut, niveaux 2 et 3 sur choix explicite pour les lots. Verrous respectés, conflits signalés, validation humaine des données de sécurité. Historique et restauration tenant compte des modifications ultérieures.

PDF prioritaire avec prévisualisation et modèles fournis, fiche A4 individuelle et catalogue de deux produits par page envisagés. PowerPoint optionnel, éditeur graphique ultérieur. Charte des documents indépendante du thème de l’application.

## Architecture et persistance

Les décisions ci-dessus restent la référence. Le [dossier technique](architecture.md) décrit leur traduction proposée, le périmètre du prototype et les extensions à valider.
