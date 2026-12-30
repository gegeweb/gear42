# Compatibilités techniques · Gear42 0.4

## Décisions acquises

La relation COMPATIBLE_WITH est symétrique et non transitive. Les rôles d’accessoire, de dépendance et d’alternative sont indépendants. Une solution doit figurer parmi les candidats du [besoin fonctionnel](dependances.md). Les [règles de vérification humaine](provenance.md) restent applicables aux données de sécurité.

## Douze principes validés

### Décrire la compatibilité

1. **Portée.** Décrire un usage précis entre deux références, avec domaine, rôles, interfaces et modes concernés. Une seule paire symétrique peut porter plusieurs évaluations. Inverser la fiche de consultation conserve les rôles techniques. Une liaison dans le sens opposé demande sa propre évaluation lorsque les rôles changent.
2. **Conditions.** Préciser le profil, les versions, les options, les accessoires nécessaires et les restrictions. Distinguer une liaison directe d’une solution via adaptateur. Contrôler chaque segment et la fonction de conversion requise. Deux liaisons compatibles ne prouvent pas à elles seules la compatibilité de la chaîne.
3. **Déclarations.** Autoriser une déclaration positive, conditionnelle ou explicitement négative, liée à son périmètre, sa source, sa date et son état de vérification. Exiger un motif pour une exclusion. Réunir les déclarations sous la même paire, sans neufième relation. Ne déduire aucune incompatibilité de l’absence de lien.

### Construire les contrôles

4. **Règles réutilisables.** Configurer dans un éditeur guidé le domaine, les rôles, les familles ou interfaces visées, les propriétés par UUID, l’opérateur et la gravité. Distinguer critères indispensables et recommandations. Versionner les règles séparément des propriétés du [dictionnaire](dictionnaire.md). La famille principale peut proposer des contrôles. Seule leur portée explicite détermine leur application.
5. **Opérateurs typés.** Proposer égalité, seuil, inclusion complète d’une plage, intersection non vide, appartenance et options communes. Comparer les identifiants des choix et les [mesures normalisées](comparaisons.md), avec bornes et tolérances, sans marge de recherche. Pour des versions numériques structurées, comparer les composantes entières. Signaler les formats non reconnus.
6. **Cohérence des occurrences.** Exiger que les critères liés concernent la même occurrence et le même mode. Pour plusieurs listes de modes, chercher un couple complet admissible. Ne pas additionner des capacités exclusives. Afficher le couple retenu et les autres solutions possibles.
7. **Logique et incertitude.** Pour chaque critère applicable, distinguer satisfait, non satisfait et indéterminé. En ET, un échec suffit. En OU, une réussite suffit. Dans les autres cas, conserver l’incertitude si une entrée manque. Écarter les branches hors périmètre. Sans contrôle applicable, ne produire aucun avis positif. Une mesure imprécise à cheval sur une limite reste indéterminée si le critère exige une garantie.

### Exploiter les résultats

8. **Conclusion contextualisée.** Afficher Compatible, Sous conditions, Incompatible, Indéterminé ou En conflit. Réserver Sous conditions à un chemin identifié dont les prérequis sont connus. Un chemin incomplet ne couvre pas encore une dépendance. Pour un usage évalué, un échec indispensable écarte ce chemin. Un simple avertissement reste visible sans bloquer.
9. **Arbitrage.** Montrer séparément les déclarations, les contrôles et la décision humaine. Une exclusion applicable bloque la recommandation même si les tests disponibles réussissent. Une contradiction sur le même critère et le même périmètre impose un arbitrage motivé et historisé. Une déclaration précise peut compléter un contrôle indéterminé après vérification humaine. Aucune dérogation ne contourne une exigence de sécurité.
10. **Explication et actualisation.** Depuis les deux fiches, présenter les valeurs retenues, leurs sources, les conversions, les règles appliquées et les motifs. Réévaluer après changement d’une entrée utile, d’une surcharge, d’un mode ou d’une règle. Signaler les décisions à revoir. Une suggestion calculée ne crée ni ne supprime automatiquement une association. Conserver les résultats des anciennes simulations.
11. **Demandes et simulations.** Évaluer les affectations réellement demandées. La présence de deux articles dans une liste ne prouve pas qu’ils seront raccordés. Bloquer les affectations incompatibles ou en conflit. Un besoin obligatoire indéterminé reste à préciser. Rechercher une autre solution admise avant de proposer un ajout. Vérifier les capacités partagées après le contrôle individuel.
12. **Interface.** Dans Associations, filtrer les compatibilités par domaine, état et origine de l’avis. Permettre de tester deux références sans les lier, modifier temporairement les paramètres et ouvrir la propriété en cause. Réserver l’enregistrement d’une déclaration à une action explicite.

## Recette fictive

Une interface possède deux modes exclusifs. Le mode A fournit 8 canaux à 48 kHz et le mode B en fournit 4 à 96 kHz. Le besoin exige une fréquence exacte et un nombre minimal de canaux. Les résultats portent seulement sur ces deux critères.

| Demande | Conclusion attendue |
|---|---|
| 8 canaux à 48 000 Hz | Compatible en mode A |
| 4 canaux à 96 kHz | Compatible en mode B |
| 8 canaux à 96 kHz | Incompatible en liaison directe pour les modes déclarés exhaustifs |
| 8 canaux à 96 kHz, capacité du mode B inconnue | Indéterminé |
| 4 canaux à 96 kHz, option requise non installée | Sous conditions, besoin non couvert |
| Même usage autorisé et interdit par deux documents applicables | En conflit, recommandation suspendue |

Vérifier aussi les bornes adjacentes ouvertes et fermées, les versions 2.9 et 2.10, la lecture inverse et une demande portant sur deux usages simultanés incompatibles. Contrôler que la simulation ne modifie pas les fiches.
