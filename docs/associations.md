# Onglet Associations · Gear42

## Décisions acquises

Les huit relations relient des références du même catalogue. Le sens inverse est déduit. Compatibilité et alternative sont symétriques. Une variante possède un seul parent. Les ensembles peuvent être imbriqués sans cycle. Les dépendances peuvent former des groupes de choix. La capacité de conditionnement appartient à PACKAGED_IN. Une licence immatérielle peut être un accessoire. Une modification significative enregistrée des associations entraîne le retour de la fiche validée à « À vérifier ».

## Libellés proposés

Lire chaque ligne en partant de la fiche ouverte. Pour A → B, la première expression apparaît sur A et la seconde sur B.

| Relation | Depuis A | Depuis B |
|---|---|---|
| HAS_ACCESSORY | A a pour accessoire B | B est un accessoire de A |
| REQUIRES | A nécessite B | B est requis par A |
| COMPATIBLE_WITH | A est compatible avec B | B est compatible avec A |
| COMPOSED_OF | A contient B dans sa composition | B fait partie de A |
| PACKAGED_IN | A se transporte dans B | B peut transporter A |
| ALTERNATIVE_TO | A est une alternative à B | B est une alternative à A |
| REPLACES | A remplace B | B est remplacé par A |
| VARIANT_OF | A est une variante de B | B a pour variante A |

## Huit principes validés pour la maquette

1. **Lecture par usage.** Présenter six groupes repliables dans cet ordre, Accessoires, Dépendances, Compatibilités, Composition, Conditionnements, puis Variantes, alternatives et remplacements. Distinguer les sens par sous-rubrique. Masquer les groupes vides en consultation et les rendre accessibles en édition. Compter les liens directs, sans doubler une relation symétrique.
2. **Ligne synthétique.** Afficher code, titre traduit, nature de l’article lié et rôle depuis la fiche courante. Selon la relation, ajouter quantité, capacité, groupe de choix ou préférence principale. Réserver les conditions d’usage, notes internes et justificatifs au détail dépliable. Signaler les références archivées.
3. **Navigation.** Filtrer par texte, type et sens. Ouvrir la fiche liée en consultation dans la même modale. Au retour, retrouver le brouillon, l’onglet, le filtre et la position de départ. Ne pas empiler de modales.
4. **Ajout guidé.** Choisir une expression orientée puis rechercher par code actuel ou ancien, référence interne, désignation, marque, modèle ou SKU. Présenter une phrase de contrôle avant ajout. Depuis la fiche d’une licence, « Est un accessoire de » crée le même lien que « A pour accessoire » depuis le matériel.
5. **Rôles indépendants.** Autoriser plusieurs relations distinctes entre les mêmes références. Un accessoire peut être facultatif ou également requis. Une compatibilité n’implique aucune obligation. Une alternative entre articles ne satisfait pas automatiquement une dépendance. Pour un choix obligatoire, présenter les candidats explicitement regroupés sous « Au moins un parmi ».
6. **Quantités et transport.** Distinguer la quantité incluse dans un ensemble, la quantité nécessaire à l’utilisation et la capacité d’une caisse. Partager la préférence et la capacité avec [Logistique](fiche-logistique.md). Réserver le contenu effectif aux [configurations de chargement](chargements.md). Une licence peut être requise ou incluse sans ajouter de poids, de volume ou de colis.
7. **Cohérence.** Refuser un lien vers soi-même, les doublons y compris inversés pour les relations symétriques, les cycles de composition et de variantes et le second parent d’une variante. Présenter le chemin du conflit. Avertir si un retrait affecte une configuration ou un choix obligatoire. Distinguer retrait du lien et suppression de l’article.
8. **Enregistrement commun.** Conserver les changements dans le brouillon de la fiche, y compris les changements visibles dans Logistique. Annuler les abandonne ensemble. Enregistrer une seule relation et actualiser les deux lectures. Historiser la modification. Voir les [règles validées de gestion et de présentation de l’onglet](gestion-associations.md).

Voir les [règles validées des accessoires et dépendances](dependances.md) et les [contrôles de compatibilité validés](compatibilites.md). Voir aussi les [principes validés des ensembles](ensembles.md) et les [règles validées des variantes, alternatives et remplacements](variantes.md).

## Parcours de vérification proposés

- Créer un lien depuis une licence, le retrouver depuis le matériel puis ajouter une dépendance distincte. Vérifier que la licence ne génère aucun colis.
- Déclarer A compatible avec B puis tenter B compatible avec A. Refuser le doublon. Une compatibilité entre B et C ne crée aucun lien implicite entre A et C.
- Sur la X8, retrouver le FLY/X8X2+LYRES et sa capacité de deux unités. Modifier le brouillon, comparer les deux onglets puis annuler.
- Construire un ensemble imbriqué et tenter de lui ajouter un ancêtre. Montrer la boucle et conserver le brouillon antérieur.
