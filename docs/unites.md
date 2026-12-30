# Unités de mesure, conversions et précision · Gear42 0.3

## Huit principes validés

1. Gear42 fournit un référentiel centralisé de grandeurs et d’unités, extensible par catalogue. Les utilisateurs peuvent créer des unités personnalisées. Les facteurs des unités normalisées fournies sont protégés.
2. Chaque grandeur possède une unité de référence.
3. Conserver la valeur et l’unité d’origine de chaque mesure.
4. Normaliser automatiquement les valeurs pour les recherches, les comparaisons et les calculs.
5. Autoriser les conversions proportionnelles, avec décalage et spécialisées entre unités compatibles.
6. Séparer précision de saisie, de calcul et d’affichage.
7. Changer d’unité convertit la mesure par défaut. La commande « Corriger l’unité » rectifie une erreur de saisie.
8. Gérer indépendamment la langue, l’unité de présentation et l’unité de stockage.

## Contraintes logistiques validées

Conserver la saisie originale et distinguer la précision de calcul de celle de l’affichage. Les dimensions logistiques sont saisies et stockées en millimètres dans l’ordre largeur × hauteur × profondeur. Les flight-cases les présentent en centimètres. Les poids net et brut utilisent le kilogramme. Une donnée absente ne vaut jamais zéro. Ces règles spécifiques priment sur les réglages généraux proposés ci-dessous.

## Parcours d’une mesure

1. **Saisie** — l’utilisateur choisit une unité autorisée et saisit une valeur. Conserver le texte numérique d’origine, l’unité et la provenance pour chaque borne ou occurrence.
2. **Référence** — convertir vers l’unité de référence de la grandeur pour contrôler, comparer, filtrer et calculer. Le diapason d’une basse saisi à 34 in donne 863,6 mm. Un filtre « au moins 860 mm » retrouve cet article.
3. **Présentation** — partir de la mesure de référence, choisir une unité autorisée, puis formater une seule fois. La fiche peut indiquer 34 in et un PDF 863,6 mm. Changer la langue du document ne change pas automatiquement le système d’unités.

En édition, distinguer « Convertir » qui conserve la mesure de « Corriger l’unité » qui modifie la mesure. Par exemple, convertir 34 in en mm donne 863,6 mm. Corriger l’unité d’une saisie erronée de 34 in en 34 mm change la valeur physique et entraîne la revalidation d’une fiche validée. Un simple réglage d’affichage conserve le statut.

## Référentiel initial proposé

La grandeur détermine quelles conversions ont un sens. Une propriété peut restreindre les unités disponibles. Les chiffres ci-dessous sont des exemples de présentation, pas des limites de stockage.

| Grandeur ou usage | Référence Gear42 | Saisie ou présentation proposées | Exemple |
|---|---|---|---|
| Longueur technique | mm | mm, cm, m, in, ft | 34 in = 863,6 mm |
| Surface | m² | mm², cm², m² | 10 000 cm² = 1 m² |
| Volume | m³ | cm³, L, m³ | 230,4 L = 0,2304 m³ |
| Masse | kg | g, kg, lb | 12 000 g = 12 kg |
| Durée | s | ms, s, min, h | 2 500 ms = 2,5 s |
| Fréquence | Hz | Hz, kHz, MHz, GHz | 20 kHz = 20 000 Hz |
| Angle plan | ° | °, rad | 180° = π rad |
| Température ambiante | °C | °C, °F, K | 32 °F = 0 °C |
| Température de couleur | K | K | 5 600 K |
| Tension | V | mV, V, kV | 230 V |
| Courant | A | mA, A | 500 mA = 0,5 A |
| Puissance active | W | mW, W, kW | 1,2 kW = 1 200 W |
| Puissance apparente | VA | VA, kVA | 2 kVA = 2 000 VA |
| Impédance | Ω | Ω, kΩ | 8 Ω |
| Niveau de pression acoustique | dB SPL | dB SPL | 129 dB SPL |
| Flux lumineux | lm | lm | 15 000 lm |
| Éclairement | lx | lx | 500 lx |
| Comptage | aucune | libellé de contexte | 5 cordes, 24 frettes |

Les mesures proviennent de la conception ou servent d’exemples fictifs. Conserver la casse des symboles et des préfixes. Les libellés et les alias de recherche sont traduisibles. Une grandeur et une unité ont chacune un UUID stable. L’unité de référence Gear42 est un choix de travail propre au catalogue.

## Conversion et validation

Pour une unité source, appliquer la relation « référence = saisie × facteur + décalage ». Pour une unité cible, appliquer « résultat = (référence − décalage cible) ÷ facteur cible ». Utiliser des facteurs positifs. Pour °F vers °C, appliquer (°F − 32) × 5/9. Une différence de température applique uniquement le facteur. Distinguer température absolue et écart dès la définition de la propriété.

- Garder les facteurs exacts sous forme de rapports d’entiers quand c’est possible. Élever le facteur linéaire au carré ou au cube pour les unités de surface ou de volume correspondantes. Pour les radians, isoler la conversion utilisant π et documenter sa précision.
- Refuser une conversion incompatible. W et VA, lm et lx, dB SPL et dBu ne partagent pas une conversion directe. Une relation dépendant d’autres données relève d’une propriété calculée. Ne jamais convertir automatiquement un diamètre commercial nominal en dimension physique vérifiée.
- Pour une plage, proposer une unité par borne. Comparer les bornes normalisées avant arrondi. « 60 Hz à 20 kHz » est valide. « 60 kHz à 20 Hz » est inversée. Une borne absente ne signifie pas zéro. Voir les [principes validés sur les opérateurs et les tolérances](comparaisons.md).
- Pour une propriété entière, rejeter une saisie fractionnaire. Si des conversions exigent des fractions, utiliser une propriété décimale. Ne pas arrondir un dénombrement pour le rendre valide.
- Effectuer les validations de limites et les comparaisons sur la mesure de référence non arrondie pour l’affichage. Ne jamais remplacer une donnée manquante par zéro dans une formule.

## Précision et présentation

| Réglage | Proposition |
|---|---|
| Saisie | Accepter la virgule ou le point décimal en édition, les espaces de groupement corrects, et le signe si la propriété l’autorise. Refuser les formes ambiguës mêlant plusieurs conventions. Pour l’import, suivre la convention du profil. |
| Stockage | Conserver la saisie exacte, y compris les zéros finaux. Représenter les décimaux par coefficient et échelle ou chaîne décimale canonique. Ne pas faire dépendre la précision du type flottant SQLite. |
| Calcul | Effectuer les conversions rationnelles exactement. Pour les opérations non exactes, proposer 34 chiffres significatifs de travail. Ne pas réutiliser une valeur formatée comme entrée de calcul. |
| Affichage | Configurer les décimales minimales et maximales par couple propriété et unité. Par défaut, supprimer les zéros finaux superflus. Arrondir au plus proche, les égalités à mi-chemin en s’éloignant de zéro. Normaliser le zéro négatif. |
| Très petites valeurs | Si une valeur non nulle s’afficherait comme zéro, augmenter la précision ou choisir une unité plus fine autorisée. En format imposé, signaler le dépassement de précision. |
| Publication | Proposer le choix du modèle, puis celui de l’article, de la famille principale la plus proche et enfin de la propriété. Respecter les contraintes logistiques. Le modèle ne réécrit pas les données. |

La précision d’affichage ne décrit pas l’incertitude de mesure. Une saisie de 12,00 kg peut être conservée telle quelle et présentée comme 12 kg. Le nombre de colis reste arrondi à l’entier supérieur selon la règle métier, indépendamment de l’arrondi de présentation.

Exemples proposés — masse en kg de 0 à 3 décimales, volume en m³ de 0 à 4, fréquence en Hz de 0 à 2, fréquence en kHz de 0 à 5. La virgule française devient un point en anglais. Conserver une espace insécable avant l’unité, sauf pour l’angle en degrés.

## Intégration proposée

Partager un service de conversion TypeScript entre l’édition, les filtres, les KPI, les champs dynamiques et les publications. Aucun calcul propre au moteur SQL dans les composants React. Prévoir dans l’adaptateur une représentation de comparaison numérique indexable pour les recherches. Ne pas trier des chaînes décimales par ordre alphabétique. Versionner les règles de conversion déjà utilisées et analyser l’impact avant tout changement de facteur.

## Cas de recette

- Vérifier que le catalogue accepte une unité personnalisée sans autoriser la modification du facteur d’une unité normalisée fournie.
- Vérifier l’aller-retour de 34 in vers 863,6 mm et le maintien de la saisie originale après plusieurs changements d’affichage.
- Vérifier 32 °F → 0 °C, −40 °F → −40 °C et un écart de 18 °F → 10 °C.
- Vérifier les plages mixtes de la X8, les limites avant arrondi, une donnée absente, zéro et une valeur non nulle très petite.
- Pour 8 X8, retrouver 4 colis, 226 kg bruts, 96 kg nets et 0,9216 m³. Conserver l’ordre des cotes du colis comme point ouvert.
- Comparer la fiche, le filtre et le PDF pour la même mesure. Refuser une conversion de lm en lx sans données supplémentaires.

## Références de métrologie

Les [facteurs de conversion du NIST](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8), les [échelles de température](https://www.nist.gov/pml/owm/si-units-temperature) et les [conventions de présentation](https://www.nist.gov/pml/special-publication-811/nist-guide-si-chapter-7-rules-and-style-conventions-expressing-values) servent de références physiques. Les préférences et règles d’arrondi de Gear42 restent à valider.
