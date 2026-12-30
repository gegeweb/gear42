# KPI, complétude et validation technique · Gear42 0.3

## Décisions acquises

Les KPI sont configurables par famille et par article. Seule la branche principale transmet les règles. La [validation de la fiche](identification.md) est volontaire et indépendante du taux de complétude. Les [calculs](calculs.md) et les [exceptions](heritage.md) déterminent les valeurs utilisables.

## Douze principes validés

### Mettre en avant les caractéristiques utiles

1. **Sélection.** Un KPI référence une propriété existante, y compris calculée ou issue de Logistique. La famille définit une sélection ordonnée. Sur l’article, permettre d’ajouter, masquer, réordonner ou rétablir les choix hérités. Ces actions ne changent ni les exigences ni les valeurs.
2. **Restitution.** Afficher la même valeur retenue dans Vue d’ensemble et Technique. Préserver les unités, seuils et tolérances. Pour les occurrences multiples, configurer une liste, une occurrence stable ou une agrégation. Un libellé court traduisible peut remplacer le libellé complet à l’écran.
3. **Navigation.** Ouvrir la propriété source depuis le KPI, déplier son groupe et signaler son origine. En consultation, masquer les KPI vides. En édition, montrer le motif d’indisponibilité et proposer l’accès à la correction. Ne jamais afficher un ancien résultat comme actuel.
4. **Indépendance.** La mise en avant ne rend une propriété ni obligatoire ni automatiquement publique. Après reclassement, signaler les sélections locales devenues inapplicables dans les exceptions.

### Mesurer la complétude technique

5. **Deux compteurs.** Afficher séparément les propriétés obligatoires et attendues satisfaites sur le total applicable de chaque catégorie. Le taux technique synthétique vaut 100 × (obligatoires satisfaites + attendues satisfaites) / (obligatoires applicables + attendues applicables). Afficher les effectifs et arrondir uniquement à l’écran. Sans exigence applicable, afficher « Non applicable ».
6. **Périmètre.** Compter chaque propriété applicable une seule fois, y compris un ajout direct. Ignorer les facultatives, les propriétés sans objet, exclues ou hors nomenclature. Les KPI, traductions, sous-propriétés et occurrences ne créent aucun point supplémentaire. Additionner les effectifs des groupes avant de calculer le taux de la fiche.
7. **Réponse complète.** Accepter zéro et faux si autorisés. Exiger une valeur retenue conforme, le respect des cardinalités et toutes les cellules obligatoires de chaque ligne commencée. Une surcharge conforme à confirmer reste renseignée mais sa confirmation bloque la validation. Une entrée obligatoire manquante conserve son propre déficit.
8. **Aide à la correction.** Actualiser les compteurs dans le brouillon, par groupe et pour l’onglet entier, indépendamment de la recherche. Distinguer les réponses absentes, incomplètes et invalides. Un clic filtre les éléments concernés et déplie leurs groupes. Annuler restaure les compteurs enregistrés.

### Contrôler et valider

9. **Gravité.** Une obligation non satisfaite, une contrainte bloquante enfreinte même sur une valeur facultative, une surcharge à confirmer ou une vérification de sécurité requise en attente empêchent la validation. Une réponse attendue absente ou un doublon configuré en avertissement reste non bloquant. Une facultative vide ne déclenche rien.
10. **Moments de contrôle.** Guider pendant la saisie, permettre l’enregistrement des fiches incomplètes en brouillon et recalculer tous les contrôles avant validation. Maintenir les refus à la saisie déjà prévus, notamment les ajouts au-delà du maximum. Afficher chaque anomalie avec sa cause et un accès à la correction.
11. **Décision humaine.** Aucun pourcentage ne déclenche ni ne suffit à autoriser la validation. Présenter les avertissements avant confirmation volontaire. Conserver auteur, date et version des règles contrôlées. Une modification significative enregistrée entraîne le retour à « À vérifier ».
12. **Publication.** Vérifier séparément le statut validé, l’absence d’archivage et les exigences du document, dont les champs dynamiques et les règles linguistiques. Autoriser les documents internes quel que soit le statut, avec mention des anomalies.

## Cas de recette proposés

| Situation | Obligatoires | Attendues | Taux | Décision technique |
|---|---|---|---|---|
| Deux attendues absentes | 4/4 | 2/4 | 75 % | Validation possible avec avertissement |
| Une obligatoire et une attendue absentes | 3/4 | 3/4 | 75 % | Validation bloquée |
| Surcharge conforme à confirmer | 4/4 | 4/4 | 100 % | Validation bloquée |
| Aucune exigence et aucune erreur | 0/0 | 0/0 | Non applicable | Aucun blocage technique |

Sur une propriété composée obligatoire, ajouter une ligne incomplète puis la compléter. Vérifier qu’un seul point est perdu puis retrouvé. Masquer un KPI et changer une famille secondaire sans modifier les compteurs. Vérifier qu’un champ dynamique obligatoire absent peut encore bloquer le document public après validation de la fiche.
