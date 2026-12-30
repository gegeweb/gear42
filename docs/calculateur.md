# Calculateur logistique · Gear42 0.4

Le mode simple conserve la comparaison d’un conditionnement à la fois définie dans [Logistique](logistique.md). Le mode combiné applique les [règles de chargement et de pesée](chargements.md) à plusieurs colis et références. La simulation ne modifie ni les fiches ni leurs préférences.

Voir les [principes validés de gestion des simulations enregistrées et du colisage](colisage.md).

## Douze principes validés

### Définir la demande

1. **Point de départ.** Depuis Logistique, préremplir la référence courante et sa quantité. Permettre d’ajouter des lignes depuis le catalogue. Regrouper les quantités entières positives d’une même référence si leurs contraintes sont identiques. Garder la correspondance avec les lignes initiales.
2. **Périmètre.** Définir les accessoires demandés et les protections requises avant comparaison. Pour chaque ensemble, choisir entre transport en bloc et répartition de ses composants. Ne jamais comptabiliser les deux. Identifier séparément les accessoires propres à chaque solution.
3. **Référence de comparaison.** Construire un scénario principal avec les préférences des articles. Compter une caisse commune une seule fois si une configuration confirmée couvre plusieurs lignes. Si plusieurs répartitions restent possibles, demander laquelle sert de référence. Si aucune ne convient, poursuivre sans écarts au principal et expliquer pourquoi.

### Construire les scénarios

4. **Colis admissibles.** Utiliser chaque configuration confirmée, pleine ou partielle autorisée, comme un modèle de colis. Chaque exemplaire apporte des quantités précises, une tare, ses accessoires, un volume extérieur et un brut retenu. Rejeter les dépassements connus et signaler les contrôles impossibles. Réserver les configurations en préparation aux essais manuels.
5. **Couverture exacte.** Chercher des nombres entiers de colis couvrant chaque quantité demandée exactement. Retrancher toutes les références d’un colis mixte en une seule opération. Une place vide autorisée ne représente aucun article supplémentaire. Ne pas ajouter de colis vide ni de matériel non demandé pour compléter un chargement.
6. **Contraintes de simulation.** Permettre d’imposer une quantité de colis, d’écarter un modèle ou de plafonner sa disponibilité pour cette simulation. Partager le plafond entre toutes les configurations du même modèle. Proposer des plafonds globaux de volume et de poids brut. En l’absence de gestion de parc, signaler que les stocks réels ne sont pas vérifiés.
7. **Calcul et limites.** Explorer d’abord les possibilités pour la référence restante ayant le moins de solutions. Éliminer les dépassements et les permutations de colis identiques. Préserver les scénarios dominés pour les extrêmes pessimistes. Si la recherche est interrompue, annoncer les meilleurs et pires résultats trouvés et signaler que les extrêmes ne sont pas garantis.

### Comparer et ajuster

8. **Critères.** Minimiser au choix le volume, le poids brut ou le nombre de colis. Permettre un second critère pour départager les ex æquo. Conserver la vue des compromis non dominés en poids et volume. Calculer séparément les maxima admissibles, sans combiner artificiellement leurs coordonnées.
9. **Données manquantes.** Afficher la couverture par critère. Un brut inconnu peut laisser le volume comparable si toutes les contraintes obligatoires sont vérifiées. Si un plafond de poids est imposé, sortir la solution non vérifiable des recommandations. Distinguer recherche partielle, données insuffisantes et impossibilité démontrée.
10. **Tableau comparatif.** Afficher composition, nombre de colis, net demandé, accessoires, tare, brut retenu, volume et écarts absolus et relatifs au principal. Omettre le pourcentage si la référence manque ou vaut zéro. Comparer les valeurs non arrondies. Conserver les ex æquo et masquer les extrêmes comparatifs avec moins de deux valeurs connues.
11. **Détail du scénario.** Déplier les colis et montrer les quantités affectées, les accessoires, les compartiments, les mesures et les alertes. Présenter un rapprochement demandé, affecté et restant par référence. Isoler les solutions écartées avec leur motif. Les sommes de volumes ne prouvent pas la faisabilité géométrique du chargement d’un véhicule.
12. **Variante manuelle.** Dupliquer une solution dans le brouillon, fixer certains colis et recalculer le reliquat. Une modification de demande ou de contraintes communes relance la comparaison. Identifier une variante incomplète et proposer de revenir aux préférences sans enregistrer de changement sur les articles.

## Recette fictive multiréférence

Reprendre les deux chargements mixtes de la [recette précédente](chargements.md) et ajouter deux caisses individuelles. Dans cet exemple, les quatre solutions assurent une protection équivalente. Les accessoires spécifiques sont déjà inclus dans les bruts. La caisse mixte a le même volume dans ses deux configurations.

| Code | Chargement confirmé | Volume extérieur | Brut retenu |
|---|---|---:|---:|
| A1 | 1 A | 0,160 m³ | 16 kg |
| B1 | 1 B | 0,100 m³ | 7 kg |
| M | 2 A + 1 B | 0,320 m³ | 47,4 kg mesurés |
| P | 1 A + 1 B | 0,320 m³ | 34 kg calculés |

Demande de 3 A et 2 B, soit 44 kg nets. Les préférences sont A1 et B1. Avec m et p caisses mixtes, les quantités individuelles restantes sont 3 − 2m − p et 2 − m − p. Ne garder que les solutions entières non négatives.

| Scénario | Colis | Volume | Brut |
|---|---:|---:|---:|
| 3 A1 + 2 B1 · principal | 5 | 0,680 m³ | 62 kg |
| P + 2 A1 + B1 | 4 | 0,740 m³ | 73 kg |
| 2 P + A1 | 3 | 0,800 m³ | 84 kg |
| M + A1 + B1 | 3 | 0,580 m³ | 70,4 kg |
| M + P | 2 | 0,640 m³ | 81,4 kg |

Le principal minimise le poids. M + A1 + B1 minimise le volume. M + P minimise le nombre de colis. Avec une seule caisse mixte disponible, éliminer M + P et 2 P + A1. Avec un plafond de 65 kg et 0,600 m³, aucune combinaison ne convient. Une recherche interrompue avant examen complet ne permet pas cette conclusion.

Voir les [règles du socle commun, origine et douane](fiche-logistique.md) pour les contrôles par usage.
