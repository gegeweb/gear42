# Onglet Logistique · Gear42

## Décisions acquises

Le [dossier de conception](conception.md) distingue matériel, conditionnement et ensemble. Chaque référence est un article. Les dimensions et les poids sont gérés dans Logistique et réutilisables dans les autres onglets. La maquette 0.2 enregistre déjà le poids net dans SQLite. Les associations et le calculateur métier sont prévus en 0.4.

Respecter les [unités logistiques](unites.md). Saisir et conserver largeur × hauteur × profondeur en millimètres. Présenter les flight-cases en centimètres. Exprimer les poids en kilogrammes. Une donnée absente ne vaut jamais zéro.

La capacité entière positive appartient à la relation PACKAGED_IN. Plusieurs configurations mixtes avec quantités sont possibles. Conserver le poids brut calculé et le poids brut mesuré, avec priorité au mesuré. Les ensembles peuvent être imbriqués sans cycle et leur poids calculé peut être surchargé manuellement.

## Huit principes d’organisation validés

1. **Synthèse.** Afficher en tête les dimensions, le poids propre et le volume d’encombrement de la référence. Identifier séparément le conditionnement et la configuration retenus pour toute donnée de transport.
2. **Caractéristiques physiques.** Présenter trois champs explicitement nommés, le poids net et le volume du parallélépipède englobant en m³. Calculer ce volume par le produit des trois cotes en mm divisé par un milliard. Laisser le résultat indisponible si une cote manque. Pour un conditionnement, identifier le poids propre comme poids à vide.
3. **Conditionnements.** Depuis le matériel, lister les conditionnements compatibles, leur capacité et les configurations disponibles. Depuis le conditionnement, montrer les articles admissibles par lecture inverse des mêmes liens. Ouvrir la fiche liée depuis la ligne. Partager les relations avec Associations sans seconde saisie.
4. **Configurations de chargement.** Décrire chaque chargement par un nom, des références et des quantités. Distinguer capacité et contenu effectif. La compatibilité individuelle de deux articles avec une caisse ne suffit pas à autoriser leur chargement simultané. Pour un ensemble, reprendre la composition définie dans Associations sans compter deux fois ses composants.
5. **Poids de transport.** Détailler poids à vide, contenu, poids brut calculé, mesure éventuelle et valeur retenue. Rattacher la mesure à un chargement précis. Signaler une mesure à revoir si le contenu change. Conserver les sources, les justificatifs et l’historique.
6. **Simulation.** Proposer un calculateur repliable accessible en consultation et en édition. Choisir la quantité de matériel et le chargement. Afficher colis complets et partiels, poids net demandé, poids brut et volume extérieur total. La simulation seule ne modifie ni la fiche ni son statut.
7. **Résultats incomplets.** Afficher chaque résultat calculable et nommer les données manquantes pour les autres. Pour un dernier colis partiel, utiliser son contenu réel connu et une mesure correspondante ou un calcul complet. Ne jamais proratiser le poids brut du colis plein. Compter le volume extérieur entier si la même caisse est utilisée.
8. **Navigation et contrôles.** Reprendre les groupes repliables de [Technique](technique.md). Masquer en consultation les rubriques sans données, garder les diagnostics des résultats incomplets et présenter en édition les rubriques adaptées à la référence. Signaler les modifications significatives avant enregistrement conformément aux [règles de validation](identification.md).

Voir les [règles validées de chargement et de pesée](chargements.md) et les [principes validés du calculateur multiréférence](calculateur.md).

## Cas de référence et points ouverts

La X8 mesure 250 × 424 × 264 mm et pèse 12 kg. Son volume d’encombrement est de 0,027984 m³. Le FLY/X8X2+LYRES contient deux X8. Les cotes communiquées sont 60 × 64 × 60 cm. Leur affectation aux axes reste à confirmer. Le volume de 0,2304 m³ est indépendant de cette affectation.

| Demande | Colis | Net des X8 | Brut transporté | Volume transporté |
|---|---|---|---|---|
| 8 X8 | 4 pleins | 96 kg | 226 kg | 0,9216 m³ |
| 7 X8, même caisse pour le dernier colis | 3 pleins et 1 partiel | 84 kg | 169,5 kg connus + dernier colis à déterminer | 0,9216 m³ |

Les 56,5 kg fournis concernent le chargement complet. La différence de 32,5 kg avec les deux X8 inclut tout autre élément du chargement. Le poids à vide, le détail des lyres et le contenu du colis partiel restent à préciser.

## Demandes complémentaires retenues

Désigner un conditionnement principal par article pour initialiser les calculs. Lorsque plusieurs solutions existent, présenter les plus favorables et les plus défavorables en volume et en poids brut pour la demande simulée.

## Douze principes validés pour les caractéristiques physiques et la comparaison

### Caractéristiques physiques

1. **Profils nommés.** Distinguer utilisation et transport hors conditionnement. Autoriser plusieurs profils par contexte, dont un par défaut. Exemples pour un pied, déployé à hauteur de travail, déployé au maximum et replié. Un profil commun peut être utilisé dans les deux contextes si les cotes sont identiques. Ne jamais supposer cette équivalence.
2. **Orientation.** Conserver largeur, hauteur et profondeur dans une orientation de référence décrite par une note ou un schéma. Identifier chaque variante, par exemple roulettes montées ou retirées. Une permutation des axes peut modifier la compatibilité sans modifier le volume.
3. **Mesures.** Accepter les cotes partielles strictement positives en mm. Distinguer inconnu et sans objet. Rattacher sources, vérification et verrous aux cotes. Conserver un poids propre commun sauf variation justifiée par la configuration physique. Ne pas additionner deux fois un accessoire déjà compris dans ce poids.
4. **Encombrement extérieur.** Pour un colis, utiliser le profil fermé prêt à transporter, avec toutes les parties saillantes en place. Conserver séparément le profil ouvert pour l’usage. Pour un équipement sans caisse, utiliser le profil de transport uniquement si le transport sans conditionnement est explicitement admis.
5. **Espace utile.** Distinguer cotes intérieures brutes et espace réellement disponible après mousse, calage et cloisons. Prévoir des compartiments nommés avec dimensions utiles propres et, si nécessaire, dimensions de passage. Signaler les incohérences à orientation égale. Ne pas déduire une capacité du seul rapport des volumes.
6. **Volumes.** Calculer chaque enveloppe rectangulaire en m³ par largeur × hauteur × profondeur / 1 000 000 000 avec les cotes en mm. Additionner uniquement des compartiments distincts sans chevauchement. Identifier une somme partielle. Pour une forme irrégulière, qualifier le résultat de volume d’encombrement. Une contenance déclarée en litres reste une donnée distincte. Comparer avant arrondi.

### Choix et comparaison des conditionnements

7. **Préférence.** Marquer au plus une association PACKAGED_IN comme principale pour chaque article. Si elle propose plusieurs chargements, préciser la configuration par défaut. Afficher une étoile et permettre de déplacer la préférence en une seule opération. Un même flight-case peut être principal pour plusieurs articles.
8. **Simulation.** Présélectionner la préférence compatible. À défaut, proposer la seule option admissible ou demander un choix entre plusieurs. Signaler une préférence devenue indisponible. Changer de solution pour un calcul ne modifie pas la fiche. Réserver la modification durable à l’édition.
9. **Périmètre comparable.** À quantité, accessoires, exigences de protection et contraintes identiques, évaluer chaque couple conditionnement et configuration admissible. Distinguer les options écartées et leur motif. Pour cette première étape, simuler une solution à la fois, sans mélange de modèles de caisses. Les résultats décrivent les options évaluées.
10. **Totaux.** Avec une quantité Q et une capacité effective C du chargement choisi, compter Q divisé par C arrondi au supérieur. Additionner les volumes extérieurs de tous les colis, partiels inclus. Additionner les poids bruts retenus pour leurs contenus réels. Recalculer à chaque changement de quantité.
11. **Extrêmes indépendants.** Afficher la préférence, la sélection courante et les minima et maxima par critère, avec écarts par rapport au principal si connu. Conserver les ex æquo. Écarter une valeur inconnue du seul classement concerné, préciser la couverture et ne pas annoncer d’extrêmes comparatifs avec moins de deux résultats connus.
12. **Arbitrage.** Montrer une solution commune si elle minimise les deux critères. Sinon, identifier les compromis non dominés, pour lesquels aucune autre solution complète ne fait aussi bien sur les deux critères et mieux sur au moins un. Proposer le tri volume puis poids ou poids puis volume. Présenter également les maxima séparément sans fabriquer de colis combinant deux extrêmes incompatibles.

### Recette comparative fictive

Huit unités identiques, mêmes accessoires et protection, trois chargements homogènes. Ces données ne décrivent pas la X8.

| Solution | Unités par colis | Volume extérieur par colis | Brut par colis plein | Colis | Volume total | Brut total |
|---|---:|---:|---:|---:|---:|---:|
| A · Principal | 2 | 0,240 m³ | 55 kg | 4 | 0,960 m³ | 220 kg |
| B · Compact | 4 | 0,440 m³ | 118 kg | 2 | 0,880 m³ | 236 kg |
| C · Léger | 1 | 0,135 m³ | 25 kg | 8 | 1,080 m³ | 200 kg |

B économise 0,080 m³ avec 16 kg supplémentaires par rapport à A. C économise 20 kg avec 0,120 m³ supplémentaires. Les trois solutions sont non dominées. Effacer le poids de C et vérifier que le classement par volume reste complet et que les poids ne sont comparés que pour A et B. Tester aussi des ex æquo, une préférence indisponible et le passage de huit à sept unités.

Voir les [règles du socle commun, origine et douane](fiche-logistique.md) pour les contrôles par usage.
