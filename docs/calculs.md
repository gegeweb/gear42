# Propriétés calculées · Gear42 0.3

## Cadre existant

Le [dictionnaire](dictionnaire.md) distingue le type de donnée et son mode d’obtention. Les [unités](unites.md), les [qualificatifs](comparaisons.md), les [occurrences](listes-et-occurrences.md) et les [règles d’héritage](heritage.md) s’appliquent aux calculs. Le calcul logistique entre articles relève de la 0.4. La priorité du poids brut mesuré sur le poids brut calculé y reste acquise.

## Douze principes validés

### Définir une formule

1. **Portée.** En 0.3, calculer sur une seule fiche et produire un entier, un décimal ou un booléen par propriété ou par ligne composée. Définir la formule dans le dictionnaire. Une famille peut choisir une variante compatible et versionnée. Sur la fiche, autoriser uniquement une dérogation au résultat.
2. **Éditeur guidé.** Sélectionner les propriétés par leur libellé traduit et conserver leurs UUID et rôles. Proposer constantes avec unité, parenthèses, opérations arithmétiques, comparaisons, logique, condition, test de présence, arrondi explicite, somme, minimum, maximum, moyenne et comptage. Prévisualiser le résultat sur une fiche exemple. Stocker une expression structurée évaluée par le service métier, sans script libre ni SQL.
3. **Cohérence des mesures.** Contrôler les types, les grandeurs et l’unité du résultat avant activation. Normaliser les entrées sans arrondi d’affichage. Refuser les opérations non définies pour la grandeur, notamment une addition ordinaire de niveaux en dB SPL. Pour une plage ou une tolérance, sélectionner explicitement la borne ou la nominale disponible. Un seuil seul ne fournit aucune valeur exacte.
4. **Occurrences.** Choisir la ligne courante, une occurrence identifiée ou une agrégation explicite. Calculer les expressions par ligne avant agrégation. Une cellule requise manquante rend la somme incomplète. Le comptage d’une collection explicitement vide donne zéro. Une collection non renseignée reste inconnue.

### Suivre les dépendances

5. **Cycles.** Vérifier les dépendances directes et indirectes après héritage, y compris les branches conditionnelles et les agrégations. Refuser l’activation d’une boucle en affichant son chemin, même en présence d’une surcharge.
6. **Recalcul.** Recalculer les résultats concernés dans l’ordre des dépendances après modification des entrées, occurrences, règles, formules ou valeurs retenues. Prévisualiser dans le brouillon. Enregistrer ensemble valeurs et historique à la confirmation. Un changement de libellé ou d’unité d’affichage seul ne rend pas un calcul caduc.
7. **Indisponibilité.** Distinguer une entrée manquante, une dépendance exclue ou hors nomenclature et une erreur telle qu’une division par zéro. Indiquer le chemin jusqu’à la cause. Évaluer uniquement la branche conditionnelle choisie. Préserver zéro et faux. Réserver le dernier résultat valide à l’historique si le calcul échoue.
8. **Traçabilité.** Conserver la version de formule, les références aux révisions des entrées utilisées, les unités et le résultat. Avant activation d’une révision partagée, présenter les fiches touchées, les changements de résultats et les dérogations à revoir. Une modification significative de la fiche validée la fait repasser à « À vérifier ».

### Déroger au résultat

9. **Autorisation.** Interdire la dérogation par défaut. Si la règle effective l’autorise, demander une valeur conforme au type et aux contraintes, un motif obligatoire et un justificatif facultatif. Enregistrer auteur et date. Respecter les verrous et la validation humaine des données de sécurité.
10. **Valeur retenue.** Conserver séparément le résultat automatique et la saisie manuelle. Afficher leur origine et leur écart numérique si pertinent. Une dérogation active fournit la valeur aux calculs dépendants, recherches, KPI, champs dynamiques et publications. Autoriser une saisie justifiée quand le calcul manque de données, tout en maintenant le diagnostic et les exigences propres aux entrées.
11. **Réexamen.** Continuer le calcul en arrière-plan. Si une entrée utilisée ou la formule change, conserver la saisie avec la mention « Surcharge à confirmer », même si le résultat reste identique. La conserver pour les simulations internes et signaler les résultats dépendants. Suspendre la validation et la publication publique jusqu’à décision. Si la surcharge devient interdite ou incompatible, l’écarter des usages actifs, conserver sa trace et signaler le conflit.
12. **Retour au calcul.** Proposer « Confirmer la surcharge », « Modifier la surcharge » et « Revenir au calcul ». Prévisualiser les conséquences, y compris une éventuelle absence de résultat. Historiser la décision sans écraser la saisie précédente. Un verrou protège la saisie et sa sélection, tout en laissant le calcul de comparaison s’actualiser.

## Recette proposée sur un amplificateur fictif

La puissance cumulée déclarée additionne les produits quantité × puissance par canal pour un même régime de mesure. Cette somme descriptive ne garantit pas la puissance simultanée mesurée.

| Action | Résultat calculé | Valeur retenue |
|---|---|---|
| Renseigner 2 × 100 W et 4 × 50 W | 400 W | 400 W |
| Saisir 390 W avec un motif | 400 W | 390 W |
| Corriger la seconde ligne à 4 × 60 W | 440 W | 390 W à confirmer |
| Revenir au calcul | 440 W | 440 W |
| Effacer la puissance de la seconde ligne | Entrée manquante | Indisponible |
| Renseigner explicitement 0 W | 200 W | 200 W |

Vérifier que le déplacement des lignes conserve le résultat. Tester une boucle indirecte, une division par zéro dans une branche inactive, une exclusion par changement de famille et une dérogation verrouillée. Contrôler la même valeur retenue dans Technique, les KPI et Présentation.
