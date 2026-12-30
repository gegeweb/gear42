# Dictionnaire technique · Gear42 0.3

## Périmètre

Les [principes validés](technique.md) prévoient un dictionnaire multilingue et typé, des listes partagées, des plages, des propriétés multiples, des composés répétables et des valeurs calculées. Les six types et leurs comportements complémentaires sont validés. La configuration des définitions et les limites proposées pour la première version restent à discuter. Les données de la X8 proviennent de la conception initiale. Les autres exemples sont fictifs.

## Où définir chaque information ?

| Niveau | Responsabilité | Exemple pour la X8 |
|---|---|---|
| Dictionnaire du catalogue | Définir une notion réutilisable, son type, ses contraintes et ses unités compatibles | Impédance nominale, décimal, impédance électrique, Ω |
| Règle de famille | Affecter la propriété à un groupe, fixer l’ordre, l’exigence, l’unité d’affichage et la mise en avant comme KPI | Enceintes → Électricité → Obligatoire, KPI |
| Règle d’article | Hériter, surcharger un réglage, exclure ou ajouter une propriété | Ajouter un angle de retour à cette seule référence |
| Valeur de l’article | Conserver la saisie, son unité, les justificatifs, la vérification et le verrouillage | 8 Ω, source à renseigner |

Un groupe organise l’écran. Un composé relie plusieurs valeurs qui décrivent la même occurrence. Déplacer une propriété entre groupes ne change ni son identité ni ses valeurs.

## Six types fondamentaux validés

| Type | Code | Saisie et stockage logique | Exemple |
|---|---|---|---|
| Texte | `text` | Chaîne littérale, éventuellement traduisible. Conserver les zéros initiaux. | Révision matérielle « 02A » |
| Entier | `integer` | Nombre sans fraction. Refuser les fractions au lieu de les arrondir. | Nombre de cordes, 5 |
| Décimal | `decimal` | Nombre avec précision configurable, avec ou sans unité | Impédance, 8 Ω |
| Booléen | `boolean` | Oui, non ou réponse effacée. L’absence de réponse n’est pas une valeur booléenne. | Alimentation fantôme requise, non |
| Choix dans une liste | `choice` | Référence stable vers une option traduite, liste réutilisable entre propriétés | Type de connecteur, XLR |
| Propriété composée | `compound` | Ensemble ordonné de sous-propriétés typées, regroupées par occurrence | Connecteur, sens, quantité |

Les dates de vérification, liens documentaires, codes et commentaires disposent déjà de champs dédiés. Ajouter des types techniques spécialisés seulement si les catalogues en ont besoin.

## Comportements complémentaires validés

- **Forme** — valeur ponctuelle ou plage numérique. Une plage est une occurrence avec deux bornes liées. Comparer les bornes après conversion dans la même unité. Pour la X8, 60 Hz à 20 kHz représente 60 à 20 000 Hz. Voir les [règles validées sur les bornes et tolérances](comparaisons.md).
- **Nombre de valeurs** — une ou plusieurs occurrences ordonnées. Une liste propose des choix possibles. Le nombre d’occurrences détermine si plusieurs choix peuvent être retenus. Un composé répétable garde chaque ligne indivisible.
- **Obtention** — saisie ou calcul. Un calcul produit une valeur typée et référence ses dépendances par UUID. Refuser les cycles et signaler les entrées absentes. Une surcharge manuelle autorisée conserve le résultat calculé séparément.
- **Unité** — associer les nombres physiques à une grandeur, une unité de référence et des unités de saisie compatibles. Conserver la saisie originale et arrondir seulement à l’affichage. Une valeur sans unité reste possible. Une durée peut ainsi être un décimal en secondes ou millisecondes.
- **Langue** — traduire les libellés, définitions et options. Ne pas dupliquer une mesure par langue. Rendre les valeurs textuelles traduisibles sur demande.

Pour une première version, limiter les plages aux entiers et décimaux et les composés à des sous-propriétés simples. L’exigence reste indépendante du nombre d’occurrences. « Sans objet » qualifie l’applicabilité de la propriété. Une valeur manquante ne vaut ni zéro ni faux.

Voir les [principes validés sur les unités et les propositions d’arrondi](unites.md).

## Exemple de composé répétable

Sur une console fictive, la propriété « Connectique » est un composé répétable. Les trois colonnes sont des sous-propriétés du dictionnaire.

| Sens | Connecteur | Quantité |
|---|---|---:|
| Entrée | XLR 3 broches | 16 |
| Sortie | XLR 3 broches | 8 |
| Entrée | Jack 6,35 mm | 2 |

Une recherche « Sortie + Jack 6,35 mm » ne doit pas retenir cette console. Les critères doivent porter sur une même ligne. Conserver une source par occurrence ou par valeur selon le niveau de preuve disponible.

## Fiche de définition d’une propriété

- **Identité** — UUID stable, code lisible unique dans le catalogue, libellés, définitions et synonymes par langue. Exemple de code proposé, `nominal_impedance`. Les champs dynamiques pointent vers l’UUID.
- **Valeur** — type, forme, nombre d’occurrences, caractère traduisible et mode d’obtention. Selon le type, choisir la liste partagée, les sous-propriétés ou les dépendances du calcul.
- **Contrôles** — limites admissibles, précision, grandeur et unités compatibles. Distinguer une borne de validation d’une borne saisie dans une plage. Ne pas imposer une positivité globale aux nombres.
- **Utilisation** — familles, articles, calculs et champs dynamiques concernés. Un changement de libellé conserve les liens. Pour un changement de type ou de grandeur déjà utilisé, proposer une analyse d’impact et une conversion explicite. Désactiver une définition utilisée plutôt que perdre ses valeurs.

## Recette proposée

1. Renommer une propriété et une option de liste. Vérifier les UUID, les valeurs existantes et les descriptions dynamiques.
2. Saisir 60 Hz à 20 kHz puis inverser les bornes. Accepter le premier intervalle et signaler le second.
3. Vérifier que 0, non, absence et sans objet ont des effets distincts en consultation et dans les filtres.
4. Filtrer la console fictive par sens et connecteur sur une même occurrence.
5. Tester une dépendance absente, une valeur égale à zéro, un cycle et une surcharge de calcul.
6. Modifier l’exigence sur une famille sans changer le type de la propriété ni les règles des autres branches.

Les dix principes de gestion des [listes de valeurs partagées](listes-et-occurrences.md) sont validés. Les douze principes relatifs aux propriétés multiples et composées répétables sont également validés pour la version 0.3. Les dix [principes d’héritage et de reclassement](heritage.md) sont validés. Les douze principes de [calcul et de surcharge manuelle](calculs.md) sont validés. Les douze principes relatifs aux [KPI, à la complétude et à la validation technique](indicateurs.md) sont validés. Les douze principes de [provenance, vérification et verrouillage](provenance.md) sont validés. Les douze principes de [gestion des révisions et de restauration sélective](historique.md) sont validés.
