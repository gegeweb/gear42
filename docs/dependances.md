# Accessoires et dépendances fonctionnelles · Gear42 0.4

Les [principes d’organisation des associations](associations.md) sont validés. Les douze principes ci-dessous sont validés. La fiche décrit les besoins d’une référence. La liste de matériel détermine comment les satisfaire pour une utilisation précise, sans réservation de parc.

Voir aussi les [contrôles de compatibilité validés](compatibilites.md).

## Douze principes validés

### Accessoires

1. **Rôle.** HAS_ACCESSORY décrit un complément facultatif ou recommandé. Préciser quantité conseillée, fourniture d’origine ou séparée, conditions d’usage, ordre et justificatif. Un accessoire indispensable porte aussi une dépendance REQUIRES. Le signaler dans les deux rubriques avec une seule quantité à satisfaire.
2. **Contenu réel.** La mention « Fourni d’origine » est informative. Pour couvrir un besoin, identifier les unités effectivement incluses dans un ensemble ou confirmées pour la demande. Distinguer les unités déjà comprises dans le poids de l’article des accessoires à transporter séparément. Respecter les [règles de chargement](chargements.md).
3. **Immatériel.** Une licence peut être proposée, requise ou incluse. Conserver sa valeur et son affectation fonctionnelle. N’ajouter ni poids, ni volume, ni colis. Ne permettre le partage que si les conditions documentées le permettent et précisent le nombre d’usages simultanés.

### Dépendances

4. **Besoin nommé.** Donner au besoin un libellé multilingue et une portée. Le rendre permanent ou conditionnel à un usage explicite, par exemple « Pilotage à distance ». Une condition inconnue reste à préciser. Montrer les besoins inactifs à la demande sans les compter.
5. **Quantité.** Proposer une quantité entière positive par unité, par tranche entamée de N unités ou une fois par périmètre défini. Distinguer les unités demandées des ressources consommées (canaux, ports ou postes). Éviter de diviser une seconde fois une quantité déjà exprimée en équipements.
6. **Dépendances indirectes.** Contrôler les besoins des solutions retenues jusqu’aux éléments autonomes. Montrer le chemin depuis l’article initial. Interrompre une branche circulaire sans considérer la boucle comme une preuve de couverture. Essayer les autres candidats et signaler toute boucle restant à résoudre.

### Choix alternatifs

7. **Logique de groupe.** Tous les besoins actifs sont cumulés (ET). Un groupe obligatoire demande au moins une solution explicitement admise (OU). Une solution peut être une référence ou un ensemble déjà défini. Une relation ALTERNATIVE_TO ou COMPATIBLE_WITH seule ne crée aucun candidat.
8. **Sélection.** Pour chaque candidat, préciser conditions, capacité utilisable et préférence éventuelle. Par défaut, utiliser un seul modèle par groupe et périmètre, en autant d’unités que nécessaire. Autoriser explicitement le mélange de modèles. Écarter les options incompatibles et signaler une capacité inconnue. Conserver le choix manuel avec sa justification.
9. **Modélisation.** Distinguer le besoin, son propriétaire et les liens candidats. Référencer une même association REQUIRES dans plusieurs besoins par des appartenances distinctes, sans dupliquer la relation inverse. Faire évoluer la proposition initiale de stockage à groupe unique avant implémentation.

### Mutualisation et contrôle

10. **Partage explicite.** Une ressource est dédiée par défaut. Pour la partager, définir le périmètre (rubrique, destination ou groupe d’usage nommé), le mode de fonctionnement compatible, l’unité et la capacité effective documentée. Ne pas cumuler des capacités de modes exclusifs. Supposer les usages simultanés. Les disponibilités sont celles déclarées dans la simulation.
11. **Affectation globale.** Répartir les besoins entre les unités admissibles en respectant chaque capacité et les besoins indivisibles. Décompter une unité présente dans la liste ou incluse dans un ensemble une seule fois. Avant de proposer un ajout, examiner les autres répartitions compatibles. Montrer les capacités consommées, libres et manquantes ainsi que chaque ligne bénéficiaire.
12. **Décision et transport.** Distinguer couvert, partiel, manquant, à préciser et conflit. Présenter les ajouts proposés sans modifier la demande. Après confirmation, transmettre au [calculateur](calculateur.md) les unités physiques supplémentaires et conserver les affectations immatérielles dans la liste. Signaler les besoins obligatoires non résolus avant confirmation du plan. Une recommandation facultative ne bloque pas la préparation.

## Recette fictive

Deux références de récepteurs demandent chacune une sortie indépendante par unité. Cinq unités A et trois B fonctionnent simultanément. Un répartiteur R4 offre quatre sorties compatibles. Un R4 figure déjà dans la liste pour la première rubrique. Aucun autre équipement ne consomme ses sorties.

| Périmètre | Affectation | R4 nécessaires | R4 à ajouter |
|---|---|---:|---:|
| Commun autorisé | R1 sert 4 A, R2 sert 1 A et 3 B | 2 | 1 |
| Deux zones isolées | R1 et R2 servent 5 A, R3 sert 3 B | 3 | 2 |

Ajouter une option R8 de huit sorties. Si le mélange est interdit, comparer deux R4 avec un R8 sans additionner leurs capacités. Préserver le R4 explicitement demandé, même inutilisé, sauf retrait confirmé. Si seul A accepte R8, réserver les sorties du R4 à B avant de proposer des compléments. Vérifier également une licence limitée à deux postes simultanés pour trois usages, une capacité inconnue et une branche circulaire avec une autre solution valide.
