# Héritage et changement de famille principale · Gear42 0.3

## Décisions acquises

Seule la branche de la famille principale transmet les règles. Les familles secondaires servent au classement et à la navigation. L’article conserve ses valeurs propres et accepte des ajouts, des surcharges partielles et des exclusions. Un reclassement conserve les valeurs hors nomenclature. Le changement de famille principale est significatif. La régénération du code article reste volontaire.

## Dix principes validés

### Construction de la nomenclature

1. **Priorité par réglage.** Parcourir les ancêtres depuis la racine, puis la famille principale et enfin l’article. Le dernier réglage explicite de chaque champ prévaut. Afficher son origine dans [Technique](technique.md). Déplacer une propriété dans un autre groupe conserve son identité.
2. **Surcharge partielle.** Autoriser notamment le groupe, l’ordre, l’exigence, l’unité d’affichage compatible, les limites d’occurrences et les KPI. Distinguer « Hériter », « Définir » et « Retirer la limite » quand le champ le permet. Zéro et faux sont explicites. Rétablir un champ ou toute la règle sans toucher aux valeurs. Le type et la grandeur physique restent définis dans le dictionnaire.
3. **Exclusion réversible.** Une exclusion suspend la propriété dans la branche ou sur la fiche. Seule une réintégration explicite à un niveau plus précis peut lever une exclusion héritée. Reprendre alors les derniers réglages applicables avant exclusion. « Sans objet » garde la propriété visible en édition et dispense de la renseigner. Une valeur absente sur une propriété applicable reste à évaluer selon son exigence.
4. **Ajout direct durable.** Conserver une propriété ajoutée à l’article lors des reclassements. Si la nouvelle famille la fournit aussi, présenter une seule propriété avec les réglages locaux explicites. Conserver la trace de l’ajout pour un prochain changement. En cas d’exclusion dans la nouvelle branche, demander une décision explicite avant de réintégrer cet ajout.

### Changement de famille principale

5. **Aperçu avant enregistrement.** Depuis Identification, comparer les règles actuelles et futures, y compris les exigences avant et après surcharges. Donner accès aux lignes concernées dans Technique. Si la cible était secondaire, la retirer des secondaires. Proposer de conserver l’ancienne principale comme secondaire, option décochée par défaut.
6. **Correspondance stable.** Comparer les UUID des propriétés et les rôles identifiés dans chaque composé. Conserver les occurrences, leur ordre, leurs cellules, leurs sources, leurs traductions, leurs verrous et leur historique. Un libellé identique ne suffit jamais à transférer une valeur. Une conversion d’affichage laisse la mesure d’origine intacte.
7. **Exceptions locales.** Recalculer les règles de famille. Conserver les exclusions locales et les surcharges compatibles. Suspendre les réglages devenus inapplicables et les montrer dans l’aperçu avec leur motif. Signaler notamment une surcharge qui réduit une nouvelle exigence obligatoire. Permettre de garder la dérogation ou de revenir à la règle familiale.
8. **Valeurs hors nomenclature.** Regrouper dans « Exceptions » les valeurs dont la propriété a disparu sans ajout direct. Les retrouver par un filtre dédié et permettre leur ajout direct. Si la propriété revient, proposer sa réactivation automatique dans l’aperçu uniquement si compatible et sans exclusion. Appliquer ce choix à la confirmation. Une exclusion explicite reste prioritaire.
9. **Contrôle des conflits.** Si la propriété reste applicable, signaler toute valeur incompatible avec les règles effectives. Conserver les lignes excédentaires, les options devenues interdites et les cellules incomplètes. Autoriser le brouillon et bloquer la validation jusqu’à résolution des erreurs bloquantes. Respecter les contrôles configurés en simple avertissement.
10. **Confirmation unique.** Enregistrer ensemble classement, exceptions et historique des décisions avec date et auteur. Annuler ou échouer laisse la fiche intacte. Une fiche validée repasse à « À vérifier » et conserve la date de dernière validation. Garder la référence interne et le code article inchangés.

### Effets proposés sur les usages

| État | Complétude | Recherche et exploitation |
|---|---|---|
| Applicable, héritée ou directe | Selon l’exigence effective | Usages habituels |
| Sans objet | Hors calcul | État consultable, valeur inactive |
| Exclue ou hors nomenclature | Hors calcul | Filtre dédié, aucune utilisation automatique |
| Applicable avec erreur bloquante | Exigence non satisfaite | Visible pour correction, résultat dépendant indisponible |

Recalculer les KPI et signaler les dépendances indisponibles dans les formules et les champs dynamiques. Un champ obligatoire non résolu bloque la publication publique. Omettre un bloc conditionnel dont la condition de présence échoue. Permettre un rapport interne des exceptions à tout statut.

## Scénario de recette fictif

Reclasser une enceinte de « Retours de scène » vers « Enceintes de façade ».

| Avant | Nouvelle règle | Résultat attendu dans l’aperçu |
|---|---|---|
| Impédance de 8 Ω | Même propriété, autre groupe | Conserver 8 Ω dans le nouveau groupe |
| Angle de retour hérité de 35° | Propriété absente | Conserver 35° hors nomenclature |
| Angle de retour ajouté directement sur une autre fiche | Propriété absente | Garder 35° actif sur cette autre fiche lors du même reclassement |
| Trois connecteurs renseignés | Deux au maximum | Montrer les trois lignes et signaler le dépassement |
| Couverture horizontale absente | Devient obligatoire | Signaler la donnée manquante sans inventer de valeur |

Tester d’abord l’annulation, puis la confirmation. Revenir à la famille initiale et vérifier la reprise des 35° avec le même UUID. Refaire le trajet avec une exclusion locale et vérifier que l’angle reste exclu. Vérifier aussi qu’une modification des seules familles secondaires ne change aucune règle.
