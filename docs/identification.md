# Onglet Identification · Gear42 0.2

La maquette interactive de cet onglet est validée. Les [décisions fonctionnelles](conception.md#articles) et les propositions détaillées ci-dessous restent distinctes du périmètre simulé décrit en fin de document.

## Rôle de la fiche

Identifier une référence de catalogue, la retrouver et déterminer sa famille d’héritage. Un changement de code ne crée pas un nouvel article. Numéro de série, quantité en stock et localisation physique n’ont pas leur place dans cette fiche.

## Titre automatique · Décision validée

La marque, le modèle, la désignation et la référence fabricant (SKU) sont quatre champs distincts. Avec un modèle, le titre associe la marque et le modèle, séparés par une espace. Sans marque, le modèle suffit. Sans modèle, le titre reprend la désignation seule, même si une marque est renseignée. Le SKU ne participe jamais au titre.

| Marque | Modèle | Désignation | Titre affiché |
|---|---|---|---|
| L-Acoustics | X8 | Enceinte coaxiale passive 8 pouces | L-Acoustics X8 |
| — | BX42 | Amplificateur de basse | BX42 |
| Atelier 42 | — | Flight-case sur mesure | Flight-case sur mesure |
| — | — | Câble XLR 10 m | Câble XLR 10 m |

## Désignation multilingue · Décision validée

Chaque article doit avoir une désignation dans la langue de référence du catalogue, même si la marque et le modèle sont renseignés. Les traductions sont facultatives. Afficher la désignation dans la langue demandée si elle existe, sinon dans la langue de référence. Appliquer cette même règle au titre quand le modèle est absent.

Changer la langue de l’interface ne change pas la langue de référence. En édition, distinguer la valeur de repli d’une traduction saisie pour éviter de l’enregistrer comme traduction.

Exemple pour un catalogue de référence française consulté en anglais, sans modèle.

| Désignation FR | Traduction EN | Titre en anglais |
|---|---|---|
| Câble XLR 10 m | 10 m XLR cable | 10 m XLR cable |
| Câble XLR 10 m | — | Câble XLR 10 m |
| — | 10 m XLR cable | Enregistrement refusé |

## Référence interne et code article · Décision validée

La référence interne suit une séquence propre au catalogue et reste immuable après attribution. Le code article est généré automatiquement à partir du masque du catalogue. Il est unique dans ce catalogue et modifiable manuellement avec historique. Ni la référence interne ni le code ne remplacent l’UUID technique.

### Codes courts, régénération et alias · Décisions validées

- Les codes courts de marque et de famille sont configurables dans leurs référentiels et utilisables dans les masques indépendamment de la langue d’affichage.
- Seule une demande explicite déclenche la régénération du code d’un article existant. Modifier le masque, un code court, la famille, la marque ou le modèle laisse le code enregistré intact.
- Après tout changement enregistré, manuel ou généré, l’ancien code reste un alias de recherche du même article. Aucun autre article du catalogue ne peut le reprendre, même après archivage du premier. La règle vaut aussi lors d’une duplication ou d’un import.

### Comportement proposé à la création et en modification

- À la création, afficher un aperçu du code. Respecter toute saisie manuelle, même si les champs utilisés par le masque changent ensuite.
- Au premier enregistrement, attribuer la référence définitive et vérifier l’unicité du code. En cas de doublon, conserver le brouillon et permettre la correction.
- Pour une fiche enregistrée, proposer une action explicite « Régénérer » qui place le nouveau code dans le brouillon.
- À la validation, historiser uniquement un changement effectif du code enregistré, avec date, ancien code et nouveau code. Un abandon ou un échec ne crée aucune entrée.

## Références fabricant et fournisseurs · Décision validée

Un article peut avoir au plus un SKU principal et plusieurs références alternatives du fabricant. Les alternatives désignent des références encore valables. Les anciens SKU restent recherchables dans l’historique. Chaque référence fournisseur est rattachée à sa source dans les références externes.

Exemple fictif — si le fabricant remplace le SKU principal `0042-A` par `0042-B`, rechercher `0042-A` permet toujours de retrouver la fiche. Une variante régionale encore valable `0042-EU` figure parmi les alternatives. Le code `CAT-78` du fournisseur reste associé à ce fournisseur.

### Présentation proposée

Afficher le SKU principal près du modèle. Placer sous ce champ deux commandes « Références alternatives » et « Historique », avec le nombre d’entrées. Réserver la saisie des références fournisseurs à la section « Autres identifiants ». Dans les résultats de recherche, préciser si la correspondance provient d’un ancien SKU.

## Sources et références externes · Décision validée

La source est définie une seule fois dans le référentiel du catalogue. Un article peut recevoir plusieurs références distinctes de cette même source. L’URL, le commentaire et l’état appartiennent à chaque référence.

| Champ | Libellé anglais | Règle |
|---|---|---|
| Source | Source | Obligatoire, choisie dans le référentiel du catalogue |
| Référence | Reference | Texte obligatoire, zéros initiaux conservés |
| URL | URL | Lien facultatif vers la fiche externe |
| Commentaire interne | Internal note | Facultatif, exclu des publications publiques |
| État | Status | Active ou obsolète, sans suppression |

Exemple fictif — le fournisseur A remplace sa référence `004587` par `008921`. Les deux lignes restent liées à la même fiche et au même fournisseur. Seule la première passe à l’état « Obsolète ». Ce changement ne modifie ni le SKU fabricant, ni le statut commercial, ni l’archivage de l’article.

### Présentation proposée

Dans « Autres identifiants », afficher la source, la valeur et l’état sur chaque ligne. Proposer le lien uniquement si une URL existe. Garder les anciennes références recherchables avec la mention « Obsolète ». Exclure les références externes des publications publiques par défaut.

## Familles et propriétés complémentaires · Décision validée

La famille principale et ses ancêtres constituent la seule branche d’héritage. Les familles secondaires permettent de retrouver la même fiche dans plusieurs branches. Ajouter ou retirer un classement secondaire ne change ni la fiche technique, ni les règles de complétude, ni les KPI.

Exemple de classement pour la X8 — choisir « Sonorisation › Diffusion › Enceintes » comme famille principale et « Sonorisation › Retours de scène » comme famille secondaire. Si l’angle de retour ne figure pas dans la branche principale, ajouter directement la propriété à la X8 et saisir 35°. Retirer ensuite le classement « Retours de scène » conserve cette propriété et sa valeur.

Dans l’interface proposée, l’onglet Identification regroupe les choix de familles. L’ajout de propriétés complémentaires se fait dans l’onglet Technique.

## Mots-clés · Décision validée

Les articles d’un même catalogue partagent un référentiel multilingue. Les mots-clés publics et internes coexistent dans ce référentiel. Seuls les mots-clés publics peuvent apparaître dans les publications publiques. « Générique » et « Fabrication interne » sont disponibles dès la création du catalogue. Leur présence dans le référentiel ne les attribue pas automatiquement aux articles sans marque.

### Présentation proposée

Dans « Classement et mots-clés », proposer une sélection multiple avec recherche. Identifier les mots-clés internes par un cadenas et le libellé « Interne ». Utiliser le libellé de la langue demandée ou, à défaut, celui de la langue de référence. Proposer « Generic » et « In-house fabrication » comme libellés anglais initiaux.

## Statuts et archivage · Décisions validées

| Statut interne | Anglais | Usage |
|---|---|---|
| Brouillon | Draft | État initial |
| À vérifier | Pending review | Contrôle nécessaire |
| Validé | Validated | Validation volontaire, indépendante de la complétude |

| Statut commercial fabricant | Anglais | Usage |
|---|---|---|
| Non renseigné | Unknown | Information indisponible |
| Annoncé | Announced | Commercialisation à venir |
| Commercialisé | In production | Produit au catalogue du fabricant |
| Fin de vie | End of life | Arrêt annoncé |
| Arrêté | Discontinued | Produit retiré du catalogue du fabricant |

Une modification significative enregistrée sur une fiche « Validé » la fait automatiquement repasser à « À vérifier ». Conserver la date de dernière validation dans l’historique. Le statut commercial ne détermine ni la validation ni l’archivage.

Archiver ou restaurer conserve les deux statuts, les identifiants, les propriétés, les classements, les associations, les ressources et l’historique. Masquer les articles archivés dans les listes courantes et prévoir un filtre pour les retrouver.

### Modifications significatives · Grille validée

| Changement enregistré | Effet sur une fiche validée |
|---|---|
| Marque, modèle, désignation ou traduction, code article, référence fabricant, famille principale | À vérifier |
| Applications et usages, y compris ordre, libellés et traductions partagés ou personnalisés | À vérifier |
| Description publique, propriété technique, dimensions ou poids, association, document publié | À vérifier |
| Classement secondaire, mot-clé interne, commentaire interne | Conserver Validé |
| Mot-clé public ou remplacement d’une photographie publique | À vérifier |
| Statut commercial fabricant seul, archivage ou restauration | Conserver Validé |

En édition, annoncer le changement prévu avant l’enregistrement. Si toutes les modifications significatives sont annulées avant la sauvegarde, conserver la validation. Une fiche en brouillon ne passe pas automatiquement à « À vérifier ».

### Publication des fiches · Décision validée

| Statut interne | Publication publique si active | Publication publique si archivée | Document interne, active ou archivée |
|---|---|---|---|
| Brouillon | Non | Non | Oui |
| À vérifier | Non | Non | Oui |
| Validé | Oui | Non | Oui |

Une fiche qui repasse à « À vérifier » doit être validée à nouveau avant toute nouvelle publication publique. Le statut commercial et le taux de complétude ne remplacent pas la validation.

## Codes-barres et QR codes · Décision validée

Un article peut associer des codes existants et des codes générés par Gear42. La valeur proposée par défaut pour la génération est la référence interne immuable, distincte du code article modifiable et de l’UUID technique. Ces codes identifient la référence de catalogue, sans individualiser les exemplaires physiques.

### Maquette proposée dans « Autres identifiants »

Présenter les codes sous les références externes. Exemple fictif pour un article dont la référence interne est `000289`.

| Format | Valeur encodée | Origine |
|---|---|---|
| Code 128 | 004587 | Existant · Fabricant |
| QR Code | 000289 | Gear42 · Référence interne |

- **Ajouter un code existant** — saisir le format, la valeur exacte et, si elle est connue, la provenance. Conserver les zéros initiaux.
- **Générer un code** — choisir le format et afficher la source « Référence interne » présélectionnée avec la valeur à encoder. Si la référence n’est pas encore attribuée, indiquer « Enregistrez l’article pour obtenir sa référence interne ». Ne pas encoder de valeur provisoire.
- Si le format choisi est incompatible avec la valeur, proposer de changer de format sans altérer la référence. La génération graphique et la sélection pour publication restent à détailler.

## Disposition proposée

Conserver l’en-tête, les onglets et les actions fixes. Dans la zone défilante, afficher d’abord les champs courants, avec des libellés permanents au-dessus des contrôles. Les deux colonnes se lisent de gauche à droite, ligne par ligne.

| Colonne gauche | Colonne droite |
|---|---|
| Désignation sur toute la largeur | |
| Code article | Référence interne en lecture seule |
| Marque | Modèle |
| SKU principal | Références alternatives et historique |
| Famille principale sur toute la largeur | |

Sous ces champs, proposer trois sections repliables. Afficher le nombre de valeurs pour les listes. Une section contenant une erreur s’ouvre automatiquement à la validation.

1. **Classement et mots-clés** regroupe les autres familles et les mots-clés.
2. **Statuts** présente les deux états indépendants côte à côte.
3. **Autres identifiants** réunit les références externes, codes-barres et QR.

## Champs et comportement proposé

| Libellé français | Libellé anglais | Saisie et contrôle |
|---|---|---|
| Désignation | Name | Obligatoire dans la langue de référence. Traductions facultatives. Limite proposée de 120 caractères par langue. Après suppression des espaces aux extrémités, une valeur vide est considérée comme absente. |
| Code article | Item code | Obligatoire et unique dans le catalogue. Généré selon le masque du catalogue, modifiable manuellement avec accès à l’historique. Conserver ancien code, nouveau code et date lors de l’enregistrement uniquement. |
| Référence interne | Internal reference | Séquentielle, unique, copiable et immuable après attribution. Lors de la création, afficher « Attribuée à l’enregistrement ». |
| Marque | Brand | Recherche dans les marques du catalogue. Marque ou dispense motivée à la validation. Ne jamais créer une marque fictive pour remplacer une valeur absente. |
| Modèle | Model | Facultatif. Conserver la graphie du fabricant. Traiter un champ composé uniquement d’espaces comme une valeur absente. |
| SKU principal | Primary manufacturer SKU | SKU ou dispense motivée à la validation. Conserver les zéros initiaux. Vérifier la combinaison marque et SKU dès que les deux sont renseignés. En cas de doublon, montrer l’article concerné et exiger une justification pour déroger à l’unicité. |
| Références fabricant alternatives | Alternative manufacturer references | Valeurs textuelles multiples. Préserver les zéros initiaux. |
| Anciens SKU | Previous SKUs | Historique consultable et indexé pour la recherche. |
| Famille principale | Primary family | Obligatoire. Sélecteur hiérarchique avec recherche et chemin complet. Seule cette famille détermine l’héritage. Préserver les valeurs hors nomenclature si la famille change. |
| Familles secondaires | Secondary families | Classement et navigation uniquement. Sélection multiple facultative. Exclure les doublons et la famille principale. |
| Mots-clés | Keywords | Sélection multiple facultative, notamment Générique et Fabrication interne. Aucune attribution automatique selon la marque. |
| Statut interne | Internal status | Brouillon, À vérifier, Validé. Traiter l’archivage par une action distincte. |
| Statut commercial fabricant | Manufacturer lifecycle | Non renseigné, Annoncé, Commercialisé, Fin de vie, Arrêté. Aucun effet automatique sur le statut interne. |
| Références externes | External references | Lignes facultatives répétables avec source et valeur. Refuser les lignes incomplètes et les paires identiques sur le même article. |
| Codes-barres et QR | Barcodes and QR codes | Lignes facultatives avec format, valeur textuelle et origine. Génération par défaut à partir de la référence interne. |

L’UUID technique stable reste invisible dans le formulaire courant. Il ne contient aucun préfixe métier. Le catalogue actif fournit le contexte et ne peut pas être changé depuis la fiche. Les textes de présentation et les commentaires internes seront étudiés séparément.

## Consultation et enregistrement

Dans Vue d’ensemble, afficher le titre automatique et, si elle diffère du titre, la désignation en dessous. Présenter ensuite le code article, la référence interne, la marque, le SKU principal et le chemin de famille si renseignés. Ne pas répéter la marque si elle figure déjà dans le titre. Masquer les rubriques vides. Les informations internes restent exclues des documents publics.

En modification, conserver toutes les saisies lors des changements d’onglet. Signaler chaque erreur près du champ, indiquer l’onglet concerné et conserver le brouillon en cas de conflit. Valider à nouveau côté métier et enregistrer les changements et l’historique dans une même transaction. Annuler ne laisse aucune écriture.

## Exemple et arbitrages

Pour la X8, le code de démonstration est DEMO-001, la marque L-Acoustics et la famille Sonorisation › Enceintes. Le SKU n’a pas été fourni. Ne pas le déduire du nom du modèle.

Pour la migration, conserver les désignations existantes sans découpage automatique.

Les [principes du socle](socle-0.2.md) précisent désormais le format de la référence, les composants du masque, les collisions et la comparaison stricte. La visibilité initiale des deux mots-clés fournis est interne. La [revue des référentiels](referentiels-0.2.md) précise les règles validées portant sur les SKU sans marque, les doublons, les réemplois et les usages des autres identifiants.

## Recette à prévoir

- Associer un code existant et un QR code généré par défaut au même article. Vérifier les valeurs et origines après réouverture, y compris les zéros initiaux.
- Modifier le code article, puis vérifier que le QR code généré par défaut encode toujours la référence interne initiale et que le code existant reste intact.
- Vérifier qu’aucune valeur provisoire n’est encodée avant attribution de la référence interne.

- Ajouter deux références du même fournisseur à un article, avec et sans URL. Passer la première à l’état obsolète et rouvrir la fiche. Vérifier la conservation des deux valeurs, du commentaire et du lien, ainsi que l’état actif de la seconde.
- Renommer une source utilisée par plusieurs articles. Vérifier que toutes les fiches concernées affichent le nouveau nom sans modifier les références et qu’un autre catalogue reste indépendant.

- Tester les six combinaisons de statut interne et d’archivage pour chaque destination. Vérifier notamment qu’une fiche validée, non archivée et commercialement arrêtée reste publiable.
- Pour chaque ligne de la grille, modifier une fiche validée non archivée et vérifier son statut et son admissibilité à la publication publique après enregistrement. Combiner une modification significative et une modification interne, puis vérifier qu’une nouvelle validation rétablit la publication publique.

- Créer une fiche, vérifier son statut Brouillon, puis la valider. Modifier son poids et enregistrer. Vérifier le retour à « À vérifier » et la conservation de la date de dernière validation.
- Après une nouvelle validation, modifier puis rétablir le poids avant enregistrement. Vérifier que le statut reste Validé.
- Passer uniquement le statut commercial à Arrêté. Archiver, retrouver par filtre et restaurer. Vérifier les deux statuts et les liens à chaque étape.

- Créer deux catalogues et vérifier la présence des deux mots-clés initiaux dans chacun. Renommer un mot-clé dans le premier et vérifier que le second reste inchangé.
- Associer un mot-clé public et un mot-clé interne au même article. Vérifier en français et en anglais que la fiche de travail affiche les deux et que le document public exclut le mot-clé interne, même en cas de repli linguistique.

- Tester les trois cas bilingues ci-dessus, puis les inverser pour un catalogue de référence anglaise. Vérifier que supprimer une traduction rétablit le repli sans modifier la désignation de référence.
- Vérifier les quatre exemples de titre, puis retirer le modèle et modifier le SKU. Le titre doit rester égal à la désignation après ces deux opérations.
- Créer une référence sans marque ni SKU, puis vérifier que la consultation masque les champs vides.
- Créer deux articles successifs, vérifier la progression de la séquence et la conformité des codes au masque. Modifier le masque et vérifier le comportement des fiches existantes.
- Modifier le code, annuler, puis recommencer et enregistrer. Vérifier une seule entrée d’historique et la stabilité de l’UUID et de la référence interne.
- Modifier un code court de marque puis de famille. Vérifier la stabilité du code article, régénérer et annuler, puis régénérer et enregistrer.
- Après deux changements successifs, rechercher chacun des anciens codes et retrouver la même fiche avec son code actuel. Refuser leur attribution à un autre article avant et après archivage. Vérifier qu’un autre catalogue reste indépendant.
- Tester un code en double dans le même catalogue puis dans un catalogue indépendant.
- Remplacer un SKU principal, vérifier que les deux valeurs retrouvent le même article et que seule la nouvelle apparaît comme principale. Vérifier qu’une annulation ne crée aucun historique.
- Ajouter deux références alternatives et un code fournisseur. Contrôler leur classement et la conservation des zéros initiaux.
- Tester un SKU identique sur deux marques puis sur la même marque, avec et sans justification.
- Ajouter une famille secondaire qui impose une propriété obligatoire et un KPI absents de la branche principale. Vérifier que la même fiche est accessible dans les deux branches sans changement de complétude ni de KPI.
- Ajouter une propriété directement à un article, puis retirer le classement secondaire. Vérifier que la propriété et sa valeur restent sur cet article seul.
- Changer la famille principale et vérifier que les règles héritées sont recalculées sans perte des valeurs hors nomenclature ni des ajouts directs.
- Vérifier les libellés et les erreurs en français et en anglais, au clavier et à la taille minimale de fenêtre.

## Maquette Electron 0.2.0

Le prototype présente quatre sections dépliables sous les champs courants. Les références externes et les codes-barres disposent chacun de leur propre section. Le pied de fiche précise les limites de persistance. Le français est utilisé comme langue de référence dans la maquette. Le schéma 3 conserve les données d’identification par article, y compris la nature, la traduction anglaise, les classements, les références, les symboles et les statuts. Voir le [parcours de démonstration](../README.md#essayer-la-maquette-identification).

Voir les [règles du socle commun, origine et douane](fiche-logistique.md) pour les contrôles par usage.


### Gestion des référentiels en 0.2.0

Le [gestionnaire du catalogue](../README.md#référentiels-du-catalogue) gère les familles et leurs déplacements, les marques, les mots-clés et les sources. Les affectations des familles, marques et mots-clés utilisent leurs UUID. Deux marques homonymes peuvent être distinguées par un code court. La suppression des entrées utilisées est bloquée, y compris pour les marques liées à des SKU historiques. Les deux mots-clés système sont protégés.

Les changements partagés sont enregistrés en lot après présentation des usages. Les codes courts et le masque ne modifient aucun code article. La régénération explicite est vérifiée à l’enregistrement puis distinguée de la saisie manuelle dans l’historique. La [création et la duplication sélective](../README.md#gérer-les-articles-depuis-le-catalogue) réservent le numéro, vérifient le code et inscrivent la première révision dans une même transaction. Une collision ou une modification concurrente de la source annule la création sans consommer de numéro. Le déplacement d’une branche signale l’héritage à réexaminer, dont le calcul relève du futur dictionnaire technique.
