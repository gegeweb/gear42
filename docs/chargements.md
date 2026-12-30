# Conditionnements, chargements et poids · Gear42 0.4

Les [principes logistiques validés](logistique.md) restent applicables. Les douze modalités ci-dessous sont validées. Les principes du [calculateur multiréférence](calculateur.md) sont également validés.

## Conditionnements et capacités

1. **Fiche du conditionnement.** Réutiliser l’article de conditionnement et son profil de transport. Qualifier son usage (housse, caisse, flight-case, rack, palette ou autre). Décrire précisément les éléments inclus dans le poids à vide, appelé tare. Toute variante qui modifie la tare doit être identifiable.
2. **Capacité individuelle.** Porter sur PACKAGED_IN le maximum entier positif connu pour une référence donnée dans ce conditionnement. Une capacité inconnue reste vide. Signaler les lignes à contrôler sans déduire une capacité du volume ni additionner les maxima de références différentes. Une configuration explicitement confirmée peut servir pour sa recette exacte malgré un maximum général inconnu.
3. **Limites du conditionnement.** Prévoir deux limites documentées facultatives, charge utile maximale et poids brut maximal. Contrôler séparément le contenu hors tare et le colis chargé. Un dépassement écarte la solution du calcul. Distinguer une limite non renseignée d’une limite connue impossible à contrôler faute de poids. Dans ce dernier cas suspendre la recommandation. Appliquer les règles de vérification humaine aux données de sécurité.

## Chargements mixtes et accessoires

4. **Composition.** Définir des configurations nommées et versionnées. Chaque ligne précise la référence, la quantité entière positive, le rôle et le compartiment éventuel. Cumuler les lignes d’une même référence pour vérifier son plafond. Vérifier les emplacements et faire confirmer le chargement mixte avant de le proposer. Une configuration en préparation reste simulable avec avertissement.
5. **Besoin couvert.** Distinguer le matériel demandé des accessoires nécessaires au transport. Décompter simultanément les références couvertes par un même colis. Pour une demande mixte, contrôler les quantités restantes par référence et signaler tout manque ou surplus. Réserver la division avec arrondi supérieur à une demande pilotée par une seule référence avec un dernier chargement admissible.
6. **Accessoires.** Distinguer les éléments inclus dans la tare, les accessoires fixes par colis utilisé, les accessoires proportionnels à une ligne de matériel et les options explicitement sélectionnées. Un accessoire lié par HAS_ACCESSORY ne voyage pas automatiquement. Si un accessoire est lui-même demandé, affecter sa quantité au besoin sans ajouter une deuxième ligne pour les mêmes unités.
7. **Colis partiel.** Conserver la tare et les accessoires fixes. Recalculer les accessoires proportionnels à partir des quantités réelles. Prévoir une règle explicite autorisant le chargement réduit ou une variante confirmée. Ne jamais supposer qu’une configuration pleine reste admissible après retrait de matériel. Conserver intégralement le volume extérieur de la caisse utilisée.

## Poids et arbitrages

8. **Net demandé.** Additionner les quantités demandées multipliées par les poids propres retenus. Pour un ensemble, utiliser son poids retenu ou détailler ses composants selon le niveau de chargement, sans cumul. Signaler un écart si une surcharge de l’ensemble ne peut être répartie entre plusieurs colis.
9. **Contenu et brut calculé.** Par colis, additionner tout ce qui est embarqué hors tare, y compris les accessoires de transport. Ajouter la tare une fois. Si une masse nécessaire manque, présenter le sous-total connu et identifier les lignes manquantes. Ne pas déduire la tare par différence avec un brut mesuré.
10. **Pesée.** Associer chaque mesure à la version du chargement, au profil de caisse, aux options, à la date et au justificatif. Montrer les deux bruts et leur écart. Privilégier la mesure applicable, même si le calcul est incomplet. Si la composition change, conserver l’ancienne mesure dans l’historique et utiliser le nouveau calcul complet à défaut de mesure correspondante.
11. **Contradictions.** Signaler une pesée inférieure à la tare ou à la somme minimale connue. Suspendre cette mesure jusqu’à arbitrage. Si l’un des résultats indique un dépassement de sécurité, maintenir le blocage même si l’autre résultat est inférieur à la limite. Une mesure valide permet de contrôler la charge utile par différence avec une tare connue du même profil.
12. **Synthèse.** Additionner une seule fois les bruts retenus des colis physiques. Distinguer net demandé, accessoires de transport, tares, brut calculé, brut retenu et écart de pesée. Signaler les résultats incomplets et les solutions exclues avant de comparer au conditionnement principal, à service rendu équivalent.

## Recette fictive indépendante de la X8

Une caisse de 15 kg à vide reçoit deux appareils A de 12 kg, un appareil B de 4 kg, une protection de 1 kg par A et une trousse de 2 kg par caisse. La variante avec un seul A et un B est explicitement admise.

| Chargement | Net demandé | Accessoires | Contenu | Tare | Brut calculé | Brut mesuré | Brut retenu |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2 A + 1 B | 28 | 4 | 32 | 15 | 47 | 47,4 | 47,4 |
| 1 A + 1 B | 16 | 3 | 19 | 15 | 34 | — | 34 |
| Total en kg | 44 | 7 | 51 | 30 | 81 | — | 81,4 |

Pour 3 A et 2 B, compter deux colis physiques. Avec une limite hypothétique de 47,2 kg bruts, la pesée du premier colis bloque cette solution. Si le poids d’une protection devient inconnu, la mesure du premier colis reste exploitable à composition identique, le second brut devient inconnu et le total retenu est incomplet.
