# Recette manuelle · modèle article consolidé

Cette recette se déroule dans un catalogue de qualification isolé, avec fournisseurs simulés, sans clé API réelle ni données du mainteneur. Le mainteneur a validé la recette finale, 18 contrôles sur 18. Les commandes et preuves automatisées sont décrites dans [le protocole de recette](protocole-recette.md). La qualification d’un bundle macOS reste distincte et n’est pas acquise.

## Préparation

1. Créer une copie de qualification isolée; relever les chemins résolus de base, médias, préférences et cache. Vérifier qu’ils ne pointent pas vers les emplacements habituels.
2. Créer un catalogue synthétique. Ajouter Audio avec Amplification audio, Enceintes passives, Haut-parleurs et Consoles de mixage; ajouter Éclairage, Structures et Conditionnements. Ne pas réutiliser cette taxonomie dans un catalogue réel.
3. Créer les règles d’impédance seulement pour amplification, enceintes passives et haut-parleurs; ajouter une exception d’exclusion sous une famille audio pertinente. Conserver une valeur et sa source sur un article fixture pour les contrôles de révision.

## Identification et constitution progressive

1. Créer un matériel : vérifier que Matériel est présélectionné; enregistrer d’abord sans désignation, code, famille, poids ni dimensions et confirmer que la fiche reste un brouillon modifiable.
2. Compléter une référence fabricant avec marque, SKU, désignation, code et famille; tenter la validation d’abord sans SKU puis avec SKU. Vérifier que seule la fiche complète passe à Validé.
3. Créer une référence Générique puis une Fabrication interne sans SKU, avec les mots-clés correspondants. Tenter une référence de marque réelle sans SKU. Vérifier qu’aucune marque fabricant fictive n’est créée.
4. Créer une référence immatérielle sans poids ni dimensions et vérifier qu’elle peut être validée selon ses règles d’identification et de classement.

## Technique, familles et logistique

1. Créer une enceinte passive et un amplificateur audio avec poids net et L × H × P en mm. Vérifier la première section physique de Technique, les champs numériques positifs, et l’absence de champs physiques éditables en double dans Logistique.
2. Créer une console, un équipement d’éclairage et une structure. Vérifier que l’impédance n’est ni obligatoire ni déclarée applicable pour ces familles; tester héritage et exception sur les branches audio.
3. Affecter un article directement à Audio, un autre à Amplification audio, puis ajouter une sous-famille après classement. Vérifier que le parent conserve ses articles, que le filtre parent inclut parent et descendants selon la recherche existante et que l’article n’est pas déplacé.
4. Créer un conditionnement/flight-case avec dimensions de transport, dimensions utiles distinctes, option « Identique en utilisation », poids brut et capacité positive sur l’association. Vérifier affichage en cm pour le conditionnement, stockage inchangé, poids net distinct et calcul logistique réutilisant les mesures de l’article.
5. Vérifier que les compositions et simulations conservent leurs quantités contextuelles. Aucune quantité ne doit apparaître comme attribut intrinsèque ni dans la valeur unitaire.
6. Vérifier dans Origine et douane la valeur unitaire/devise indicative et les champs douaniers, sans quantité ni total. Confirmer les filtres de publication interne/publique.

## Enrichissement, échanges et documents

1. Utiliser uniquement le fournisseur simulé. Produire une proposition de propriété audio et une proposition « Width (W) 240 mm ». Vérifier que la largeur devient une proposition physique et n’est pas ajoutée au dictionnaire. Vérifier la valeur actuelle, la source et l’extrait, puis accepter/corriger/refuser avant d’enregistrer la fiche.
2. Fournir « Dimensions (W x H x D): 250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in) ». Vérifier le signalement de contradiction, l’interdiction d’accepter directement, la correction justifiée à 264,16 mm et la persistance de la décision et de la source au nouvel historique de fiche.
3. Exporter puis réimporter CSV et XLSX sur fixtures. Vérifier les champs échangés, la prévisualisation et la conservation des données pour les colonnes vides. Noter explicitement que dimensions et exemptions d’identification ne sont pas encore couvertes en round-trip. Ne pas tester ODS comme format pris en charge; il n’existe pas encore d’adaptateur.
4. Produire pour une fiche complète des PDF internes et publics en français et anglais. Vérifier l’ordre L × H × P, les unités, les sources/crédits, les mentions logistiques pertinentes, la pagination et l’absence des données internes dans le public.
5. Produire un document de travail avec une fiche incomplète. Vérifier que l’avertissement de complétude suit le contexte sans bloquer systématiquement le document de travail.

## Résultat à consigner

Documenter build/version, OS/architecture, origine du catalogue isolé, fournisseurs simulés, parcours exécutés, captures/PDF hors du dépôt, anomalies et vérification des chemins d’isolation. La qualification automatisée finale a rapporté 159 tests métier, onze parcours Electron et cinq groupes de recette isolée réussis, avec compilation réussie. Ces résultats ne remplacent pas la recette manuelle 18/18 ni ne qualifient un bundle macOS.

## Addendum · contrôle ergonomique de janvier 2027

- Depuis l’en-tête de la fiche, ouvrir « Enrichir la fiche » et vérifier que l’espace de travail s’ouvre directement avec un titre contenant marque/modèle et Gear42. Fermer puis rouvrir : les propositions du brouillon restent disponibles; la fermeture ne valide rien.
- Vérifier les libellés longs, leurs cases associées et le bouton dans une fenêtre large puis à la largeur minimale. Les contrôles automatisés vérifient les rectangles DOM; examiner également `enrichment-workspace-fr-dark.png`, sa variante `-narrow.png` et `enrichment-sources-fr-dark.png`.
- Vérifier la marque et le modèle dans Vue d’ensemble, puis les dimensions de l’article au format L × H × P. Le poids et les dimensions doivent afficher une virgule en FR et un point en EN. Les dimensions en utilisation ne sont affichées en consultation que lorsqu’elles sont distinctes et renseignées.
- La commande du bandeau ouvre l’espace de travail d’enrichissement. Vérifier la recherche officielle, l’élargissement séparé, la distinction des sources officielles/secondaires, la sélection explicite, puis l’analyse des seules sources retenues. Vérifier les propositions, les extraits, les décisions et la protection de révision avant enregistrement.
- Lire un fichier TXT/CSV/TSV puis un PDF textuel : vérifier que le texte est extrait localement sans appel fournisseur. Ajouter plusieurs extraits de fichiers et des extraits manuels au dossier documentaire, les combiner aux résultats Web, puis désélectionner une source et confirmer qu’elle n’est pas transmise. Analyser un PDF seul sans LangSearch, un extrait manuel seul puis une sélection mixte avec des fournisseurs simulés. Vérifier les pages/lignes, la provenance, les limites et l’absence de chemins locaux/fichiers binaires dans le payload. Un PDF numérisé sans couche texte exploitable reste non lisible faute d’OCR.
- Ouvrir les échanges depuis le menu natif. Vérifier le titre « Échanges de données — Gear42 », le redimensionnement et l’occupation de la largeur. L’automatisation vérifie le titre natif, la propriété redimensionnable et la largeur du dialogue.

## Addendum · anomalies de la première recette

La première recette a validé 13 contrôles sur 16. Les cas non validés étaient l’identification Générique/Fabrication interne sans SKU, la non-applicabilité de l’impédance et l’absence de propositions physiques dupliquées.

Corrections ajoutées depuis cette recette :

- Les motifs `none` et les mots-clés système sont interprétés séparément. Un seul marqueur Générique ou Fabrication interne autorise l’identification correspondante; une marque réelle conserve l’exigence de SKU.
- La marque et la famille peuvent être créées dans une fiche en cours d’édition. Le parcours de test vérifie la conservation du brouillon et le choix de la nouvelle entrée.
- Les libellés de dimensions reconnus deviennent des propositions des champs physiques. Une dimension composite sans ordre explicite reste non acceptée automatiquement.
- Les représentations métriques/impériales sont contrôlées par conversion déterministe. Une contradiction impose une correction motivée ou le refus/report.
- Les volumes d’interface sont affichés à trois décimales; les valeurs positives inférieures au seuil d’arrondi sont affichées « <0,001 » / « <0.001 ».
- Les échecs d’enregistrement conservent le brouillon et affichent une catégorie de cause lorsque celle-ci est déterminable.

**Résultat final du mainteneur : 18/18 contrôles validés.** Les tests Electron et les captures complètent la recette, sans remplacer le contrôle humain. La conformité des catalogues réels demeure hors de la qualification isolée; aucune nomenclature réelle n’a été modifiée. Les deux expérimentations indépendantes sont documentées dans le protocole : la première a été bloquée par l’isolation et la détection du dialogue, sans anomalie applicative établie; la seconde a été favorable avec réserves, ensuite couvertes par l’infrastructure et la recette finale.
