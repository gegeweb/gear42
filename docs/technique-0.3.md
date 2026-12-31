# Technique · Lots 5 à 10

## Saisie

Dans Référentiels → Dictionnaire, définir les propriétés simples puis un composé. Donner à chaque rôle un nom et une sous-propriété simple. Cocher les rôles qui forment la clé d’unicité. Associer la définition à une famille dans Nomenclature ou l’ajouter directement depuis la fiche. Une ligne se déplace avec ses UUID. Sa duplication attribue des UUID distincts à la ligne et aux cellules. Une cellule vide est absente, zéro et faux sont conservés.

Le [schéma 8](sql/migrate-v7-v8.sql) ajoute les réponses au journal de fiche. La migration ne déduit aucune valeur des maquettes. Les nouvelles démos contiennent une mesure SPL fictive persistante. L’impédance et le poids conservent leurs sources existantes. La duplication des autres données techniques est une option séparée.

## Provenance et protection

Ouvrir « Sources et vérification » sur la valeur, la ligne ou le rôle. Indiquer l’origine, la méthode d’acquisition, la confiance et l’état du contrôle humain. Enregistrer une référence datée ou paginée puis la réutiliser sur une autre réponse. « Nouvelle version » conserve l’ancienne référence et signale les usages antérieurs à réexaminer. Une preuve peut rester attachée à sa version historique.

Le service vérifie les verrous avant écriture. Une cellule protégée empêche aussi le retrait de sa ligne et la reprise de son ancienne valeur. Pour la retirer, déverrouiller avec un motif et enregistrer d’abord le déverrouillage. Les preuves sont des références textuelles. La gestion documentaire complète est différée.

## Calculs et surcharges

Dans Dictionnaire, choisir une propriété de résultat simple, ouvrir Calcul et sélectionner les entrées. Le [moteur](../desktop/calculations.ts) vérifie le graphe complet avant enregistrement. Les entrées doivent être applicables à la fiche. Une somme de rôles obligatoires incomplète reste indisponible. Une occurrence sélectionnée suit son UUID. Une somme ordinaire de niveaux en dB SPL est refusée.

Les opérations disponibles sont la somme, la moyenne, le comptage, l’addition, la soustraction, la comparaison « supérieur à », le minimum, le maximum, la sélection d’une occurrence et le test de présence. Les propriétés calculées peuvent alimenter d’autres calculs. Les mesures exactes utilisent l’unité de référence. Une formule numérique ne prend pas implicitement la borne d’une plage.

L’autorisation de surcharge est désactivée initialement. Une dérogation conserve son motif et l’état des entrées au moment de la décision. Après modification, vérifier la valeur automatique, réexaminer la dérogation ou choisir « Revenir au calcul ». Le journal conserve la version, les entrées et le résultat des calculs lors de l’enregistrement de la fiche.

### Écrire une expression

Dans Calcul → Expression, chaque opération ouvre les sélecteurs de ses arguments. Imbriquer les opérations pour définir les priorités. Les constantes acceptent une unité. Une plage exige le choix d’une borne, une tolérance permet aussi de retenir la nominale. « Si » évalue uniquement la branche retenue. Les deux branches sont contrôlées avant enregistrement. Pour obtenir un entier, préciser l’arrondi si nécessaire.

Essayer sur une fiche puis ajouter une variante pour une famille. Le moteur retient la variante la plus proche dans la lignée de la famille principale, sinon l’expression commune. L’enregistrement d’une modification partagée indique les changements de résultat et les surcharges à réexaminer. Le journal associe chaque entrée utilisée à une révision de fiche et à son identifiant.

### Exemple de fiche produit · Panneau de connexion

1. Créer une propriété entière « Quantité » et un composé multiple « Panneau ». Ajouter trois rôles entiers dans l’ordre « Groupes », « Sorties par groupe » et « Total ».
2. Sur « Total », activer « Calcul par ligne » et choisir la multiplication. Sélectionner les deux rôles précédents. Déclarer les rôles requis pour éviter une somme partielle.
3. Affecter « Panneau » à la famille voulue. Saisir deux lignes de 2 × 4 et 3 × 4. Les résultats sont 8 et 12.
4. Insérer « Panneau · Total · Somme » dans la description de la fiche. L’aperçu affiche 20. Pour utiliser également le total comme KPI ou dans une expression, créer une propriété entière calculée par somme du rôle « Total ».
5. Dans le catalogue, rechercher la somme 20 et ajouter un autre critère technique. Une recherche de 20 sur une seule ligne ne retient pas ce panneau.

## Indicateurs et validation

L’étoile applique un réglage local de KPI. Cliquer sur la valeur dans la Vue d’ensemble pour rejoindre sa source. Les compteurs de groupe et de fiche distinguent les obligations des attentes. Cliquer sur le bilan pour retrouver les réponses à compléter. Le taux ignore les facultatives, les exclusions et les propriétés sans objet. Un taux de 100 % ne vaut pas validation.

Une saisie numérique invalide et l’ajout au-delà du maximum sont refusés. Une baisse du maximum conserve les lignes existantes. Un brouillon peut rester incomplet. Les obligations manquantes, conflits, justificatifs exigés, surcharges à réexaminer et doublons bloquants empêchent la validation. Une attente absente ou un doublon en avertissement ne la bloque pas.

## Présentation et filtres

« + Propriété » insère la valeur retenue. Pour une propriété multiple, choisir la liste ordonnée, une ligne ou le nombre de lignes renseignées. Les mesures simples proposent aussi minimum et maximum, ainsi que somme et moyenne pour les unités linéaires. Sur un composé, sélectionner le rôle à agréger. Le numéro affiché aide au choix, le document conserve l’UUID. Une ligne retirée rend la référence introuvable. Un bloc conditionnel contrôlé par une propriété connue et vide est omis en entier.

Dans Filtres, sélectionner une propriété et remplir les rôles voulus. « Et propriété » ajoute une condition cumulative. Vider la sélection pour retirer la condition. Ils doivent correspondre sur la même ligne. « Somme sur un rôle » additionne explicitement les nominales. Pour deux connecteurs de quatre sorties, rechercher huit ne trouve la fiche qu’en mode somme. La marge de recherche est locale et ne modifie aucune tolérance. Les intervalles permettent aussi les recherches par couverture, inclusion et intersection.

## Journal

Comparer une révision antérieure à la révision actuelle. Cocher « Valeurs techniques », puis les lignes ou cellules à reprendre. Sans sous-sélection, le champ complet est repris, ordre compris. Une reprise ciblée conserve la position actuelle des lignes et les autres cellules. Une ligne disparue doit être reprise en entier. Contrôler les effets affichés et saisir un motif. Le service relit la source historique et vérifie la révision, les identités, les verrous et les contraintes actuelles dans la transaction de la fiche.

En cas de concurrence, « Comparer » permet aussi de reprendre dans le brouillon une ligne ou une cellule. Les autres cellules conservent les modifications enregistrées dans la fenêtre concurrente.

## Limites de la version locale

Les expressions sont limitées à 128 nœuds et 12 niveaux d’imbrication. Les rôles calculés utilisent les rôles précédents de la même ligne. Le moteur ne déduit pas de nouvelle grandeur physique à partir d’un produit ou d’un quotient. Un facteur sans unité permet de multiplier ou de diviser une mesure. Les graphes sont contrôlés de façon conservatrice sur toutes les variantes. Une sélection par UUID reste attachée à la ligne de la fiche d’origine.

La fiche FR/EN est consultable dans l’aperçu public. La [livraison prévue](feuille-0.4.md) associe la génération PDF individuelle à l’enrichissement assisté.
