# Onglet Technique · Gear42 0.2

## Décisions acquises

La famille principale et ses ancêtres définissent les propriétés héritées. Les familles secondaires servent au classement. Un article peut ajouter une propriété du dictionnaire, surcharger une partie des règles ou exclure une propriété héritée. Conserver les valeurs hors nomenclature après un changement de famille. Voir les [règles validées sur les exceptions et le reclassement](heritage.md).

Le dictionnaire multilingue et typé, les unités, conversions, règles d’héritage, KPI et champs dynamiques relèvent de la 0.3. La maquette 0.2 simule ces interactions en mémoire. Seule l’impédance de cet onglet est enregistrée dans SQLite. Le poids net est géré dans Logistique.

Une modification technique significative enregistrée fait repasser une fiche validée à « À vérifier ». La complétude et la validation restent indépendantes. Voir les [règles validées pour les KPI et les contrôles techniques](indicateurs.md) et les [règles de suivi des valeurs](provenance.md). Voir aussi les [règles validées de gestion des révisions](historique.md).

## Organisation générale validée

1. **Repères de la fiche** — afficher le chemin de la famille principale, le nombre de valeurs obligatoires manquantes et un accès aux KPI. En consultation, mettre en évidence les indicateurs sélectionnés sans dupliquer leurs valeurs en base.
2. **Propriétés par groupe** — rechercher un libellé et filtrer les valeurs manquantes ou les exceptions. Chaque groupe est repliable. Conserver l’ordre configuré par famille, ajustable sur la fiche.
3. **Exceptions** — rendre accessibles les propriétés exclues et les valeurs hors nomenclature. Permettre de rétablir une règle héritée sans effacer la valeur. Distinguer une propriété ajoutée volontairement d’une ancienne valeur conservée après reclassement.

## Exemple de regroupement pour la X8

Les mesures viennent de la conception initiale. Les groupes et intitulés restent à valider.

| Groupe | Propriété | Valeur | Forme de saisie |
|---|---|---|---|
| Acoustique | Niveau maximal de pression acoustique | 129 dB | Nombre et unité |
| Acoustique | Couverture | 100° | Angle |
| Acoustique | Bande de fréquences | 60 Hz à 20 kHz | Bornes d’une même plage |
| Électricité | Impédance nominale | 8 Ω | Nombre et unité |
| Installation | Angle de retour | 35° | Propriété ajoutée à l’article dans cet exemple |

Les dimensions et masses restent saisies dans Logistique. Un KPI technique ou une description peut les référencer sans seconde saisie.

## Édition proposée

Une ligne affiche le libellé, la valeur, l’unité et l’exigence. Un détail dépliable donne la famille d’origine de la règle, les éventuelles surcharges et la provenance de la valeur. La famille transmet la définition et les règles. La valeur propre à la référence possède sa propre source.

Distinguer les exigences « Obligatoire », « Attendu », « Facultatif » et « Sans objet ». Proposer un filtre « Obligatoires manquantes ». Zéro et faux comptent comme des réponses. Une propriété sans objet ne doit pas être signalée comme manquante. Les valeurs calculées indiquent leur origine. Voir les [modalités de calcul validées](calculs.md). Afficher les propriétés composées répétables sous forme de sous-groupes.

En consultation, masquer les rubriques vides. En édition, proposer « Ajouter une propriété » depuis le dictionnaire. Le choix de créer une nouvelle définition directement depuis la fiche reste à trancher.

## Comportement validé des groupes

- En consultation, masquer les propriétés sans valeur et les groupes vides. Afficher zéro et faux.
- En modification, montrer tous les groupes applicables. À la première ouverture, déplier ceux qui contiennent une valeur ou une propriété obligatoire manquante. Replier les groupes facultatifs entièrement vides.
- Proposer « Tout déplier » et « Tout replier ». Conserver les choix manuels pendant les changements d’onglet de la même fiche.
- Pendant une recherche, déplier automatiquement les groupes contenant des résultats.

Deux précisions proposées restent à valider. Replier aussi les groupes vides qui ne contiennent que des propriétés attendues. À l’effacement de la recherche, restaurer l’état d’ouverture antérieur.

## Dictionnaire technique

Le [dictionnaire](dictionnaire.md) décrit les six types et comportements complémentaires validés. Il distingue la définition d’une propriété, les règles héritées et les valeurs propres à l’article.

La [fiche Unités et précision](unites.md) présente la saisie, les conversions et le formatage proposés.

## Vérifications à prévoir

- Ouvrir une fiche avec un groupe vide facultatif, un groupe obligatoire incomplet et un groupe renseigné. Vérifier les ouvertures initiales et les commandes globales. Changer d’onglet, revenir puis rechercher une propriété d’un groupe replié.
- Tester une valeur numérique nulle, un booléen faux, une donnée absente et une propriété sans objet.
- Modifier l’affichage d’une plage en Hz et kHz sans altérer la valeur ni inverser ses bornes.
- Ajouter une propriété à une seule fiche, changer la famille principale et vérifier que les anciennes valeurs restent accessibles.
- Modifier la valeur d’un KPI et vérifier la cohérence entre Technique, Vue d’ensemble et les champs dynamiques de Présentation.

## Maquette interactive 0.2

La X8 illustre la consultation et la modification en français et en anglais. Le bandeau suit les exigences applicables. La démonstration utilise deux champs de fréquence distincts et calcule la largeur de bande en Hz. Les connecteurs illustrent les lignes répétables avec quantité et type. Le groupe Construction illustre les champs facultatifs vides. Couleur est l’exemple disponible pour l’ajout direct. Exceptions contient un exemple hors nomenclature. Le chemin suit Identification, les règles de famille restent fictives.

L’historique compare les valeurs et unités des propriétés communes à deux états de session. Deux états fictifs de la X8 illustrent la reprise du SPL. La commande Reprendre demande un motif et modifie uniquement le brouillon. La confirmation passe par Enregistrer. Les documents cités sont fictifs. Le référentiel complet, le contrôle des conflits par révision, les règles de validation exhaustives, la restauration de lignes supprimées et les traitements par lots restent à développer.
