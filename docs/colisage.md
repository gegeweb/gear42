# Listes de matériel, simulations et colisage

Le [calculateur](calculateur.md) et les [règles de chargement](chargements.md) sont validés. Les douze principes ci-dessous sont validés. La feuille de route situe le calculateur en 0.4 et les publications PDF en 0.7.

Voir les [principes validés de navigation logistique](navigation-logistique.md).

## Douze principes validés

### Liste de matériel

1. **Liste réutilisable.** Enregistrer dans le catalogue une liste nommée, avec rubriques ordonnées, références, quantités entières positives, contraintes et notes internes. Autoriser la sélection multiple et la duplication comme modèle. La liste ne réserve aucun exemplaire.
2. **Traçabilité des lignes.** Conserver l’identité de chaque ligne et sa rubrique après regroupement pour le calcul. Permettre de séparer deux destinations incompatibles. Répartir chaque quantité affectée entre les lignes d’origine. Conserver le choix de décomposition des ensembles.
3. **Révisions indépendantes.** Une simulation reprend une révision précise de la liste. Une correction de la liste ne modifie aucune simulation existante. Proposer de comparer puis de reprendre les changements dans une nouvelle révision de simulation.

### Simulation enregistrée

4. **Enregistrement explicite.** Une simulation ponctuelle peut rester temporaire. Enregistrer sous un nom la demande effective, les contraintes, les disponibilités déclarées, les priorités, les colis imposés et l’état de la recherche. Conserver le scénario principal, les extrêmes, les variantes épinglées et le scénario retenu, en distinguant toute recherche incomplète.
5. **Résultats datés.** Conserver les références stables, les révisions et les données utilisées pour expliquer chaque résultat enregistré, dont les codes affichés, quantités, profils, mesures, accessoires, arrondis et version du calculateur. À la réouverture, montrer les résultats enregistrés et signaler les écarts avec le catalogue actuel sans recalcul automatique.
6. **Actualisation maîtrisée.** Prévisualiser les écarts de contenu, poids, volume et admissibilité avant de créer une nouvelle révision. Conserver l’ancienne. Permettre de dupliquer et d’archiver une simulation. Un changement de sécurité rend nécessaire un nouvel examen avant réutilisation opérationnelle.

### Plan de chargement

7. **Choix explicite.** Créer un plan à partir d’un scénario retenu. Distinguer « Brouillon », « Confirmé » et « Remplacé ». Vérifier la couverture exacte de la demande, les contraintes obligatoires et les conflits de sécurité avant confirmation. Une recherche partielle peut fournir une solution admissible sans garantir son optimalité. La confirmation ne valide aucune fiche article.
8. **Identité et ordre.** Chaque colis possède un identifiant stable dans le plan et un numéro lisible. Distinguer numéro et ordre de manutention. Détailler conditionnement, configuration, compartiments, contenu, accessoires, poids, volume, destination et consignes. Un même modèle de caisse utilisé deux fois donne deux colis distincts.
9. **Révision du plan.** Toute modification d’un plan confirmé crée un brouillon dérivé. Le plan antérieur reste identifiable et devient remplacé à la confirmation du successeur. Signaler les colis et étiquettes modifiés. Le rapprochement demandé, affecté, restant et excédentaire doit être consultable par rubrique et référence.

### Documents

10. **Sorties coordonnées.** Produire depuis une même révision une liste de préparation par article, un bordereau récapitulatif par colis, une fiche de contenu par colis et des étiquettes. Ajouter si souhaité une comparaison de scénarios pour la décision interne. Distinguer matériel demandé et accessoires supplémentaires. Prévoir des cases de pointage imprimables.
11. **Contrôles de diffusion.** Appliquer les [règles de publication](conception.md) et les [modes linguistiques](presentation.md). Par défaut les documents sont internes. Marquer les brouillons, données manquantes et plans remplacés. Pour la diffusion publique, demander un plan confirmé à jour, contrôler les fiches concernées et exclure les données internes. Signaler les blocages sans supprimer silencieusement des lignes.
12. **Réédition.** Identifier le plan, la révision, la date, la langue et la pagination sur les documents. Conserver la version du modèle et les paramètres de génération. Pour une copie strictement identique, conserver le PDF produit dans le catalogue si l’utilisateur le souhaite. Distinguer cette copie d’une nouvelle génération avec les contrôles de diffusion en vigueur. Un QR facultatif d’étiquette identifie le plan, sa révision et le colis, indépendamment du code article.

## Recette proposée

Reprendre la demande fictive de 3 A et 2 B du calculateur. Retenir M + P et produire deux fiches de colis. M contient 2 A et 1 B, P contient 1 A et 1 B. Le bordereau indique 44 kg nets, 81,4 kg bruts et 0,640 m³. Les protections et les trousses figurent séparément sans être ajoutées une seconde fois aux bruts.

1. Répartir les trois A sur deux rubriques compatibles puis vérifier la correspondance avec les deux colis.
2. Modifier la demande à 4 A. L’ancien plan reste lisible et son adaptation indique un A manquant avant réoptimisation.
3. Remplacer la mesure de M par 48 kg à composition constante. À demande initiale inchangée, l’aperçu indique 82 kg, soit +0,6 kg. Vérifier la conservation du résultat enregistré de 81,4 kg.
4. Archiver une référence puis demander une nouvelle diffusion publique. Vérifier son blocage et la disponibilité du document interne annoté.
