# Variantes, alternatives et remplacements · Gear42 0.4

## Décisions acquises

Les [associations](associations.md) relient des articles distincts. VARIANT_OF admet un seul parent et interdit les cycles. ALTERNATIVE_TO est symétrique. REPLACES va du successeur vers le prédécesseur. Les inverses sont déduits. La famille principale est la seule source d’[héritage](heritage.md). Les [SKU alternatifs et historiques](identification.md) identifient un même article.

## Douze principes validés

### Variantes et déclinaisons

1. **Identité.** Une variante est une référence autonome que l’on doit pouvoir sélectionner séparément. Une déclinaison décrit la combinaison de caractéristiques qui la distingue. Conserver sur une seule fiche les autres codes du même produit et les modes configurables d’un même appareil. Créer une fiche distincte si deux versions régionales doivent être commandées ou préparées séparément.
2. **Parent de gamme.** Choisir comme parent une référence réelle de la gamme. Ses propres caractéristiques participent à la comparaison. Les articles frères partagent ce parent sans liens directs supplémentaires. Autoriser les sous-variantes avec contrôle des ancêtres. Rattacher, déplacer ou détacher une variante sans modifier ses identifiants, sa famille ou ses valeurs. Un changement de parent est une seule opération explicite.
3. **Axes de déclinaison.** Choisir des propriétés existantes du dictionnaire, par exemple longueur, finition, connectique ou édition logicielle. Identifier les axes par UUID et comparer les valeurs normalisées. Une caractéristique descriptive sans rôle distinctif reste une colonne facultative. Afficher une combinaison incomplète comme telle.
4. **Matrice.** Comparer le parent et les variantes directes dans un tableau filtrable. Signaler les combinaisons identiques après conversion des unités et demander de vérifier les axes avant création. Ne jamais fusionner automatiquement. Ne pas présumer que toutes les combinaisons théoriques existent.
5. **Création.** Rattacher une fiche existante ou créer des brouillons par duplication sélective. Prévisualiser les combinaisons retenues, les codes proposés et les collisions avec codes actifs ou réservés. Attribuer une nouvelle référence interne à chaque création. Reprendre uniquement les champs choisis, sans anciens SKU, validation ni vérifications. Aucune synchronisation automatique ultérieure entre parent et enfants.

### Alternatives commerciales

6. **Usage visé.** Déclarer une paire unique, éventuellement entre marques différentes. Préciser le besoin, les conditions, les limites, la source et la date. La relation reste symétrique. Les appréciations relatives de gamme et les conditions propres à un sens sont présentées depuis la référence consultée. Aucune transitivité.
7. **Comparaison.** Confronter les KPI, prérequis, accessoires, licences, dimensions, poids, conditionnements et valeurs pertinentes. Distinguer données inconnues et sans objet. Comparer les montants à périmètre et devise identiques. Une gamme supérieure ne garantit pas la substitution technique.
8. **Substitution.** Depuis une liste, tester une alternative sur les lignes choisies. Montrer les écarts de quantités, les besoins restant à couvrir et les conséquences logistiques. Rejouer les [compatibilités](compatibilites.md) et [dépendances](dependances.md). Une alternative ne devient pas automatiquement candidate à un besoin ou à une composition. Appliquer le changement uniquement après confirmation dans un nouveau brouillon.

### Remplacements et suivi

9. **Succession.** Enregistrer le successeur, le prédécesseur, la date d’effet si connue, le périmètre, la source et les justificatifs. Distinguer succession annoncée par le fabricant et recommandation interne. Un simple changement de SKU relève de l’historique de la fiche. Une solution interne sans succession établie relève des alternatives.
10. **Chaînes et embranchements.** Autoriser plusieurs prédécesseurs ou successeurs selon le contexte. Refuser les cycles avec affichage du chemin. Distinguer le successeur direct du dernier modèle connu sur chaque branche. Si plusieurs composants sont nécessaires ensemble, proposer une référence d’ensemble. Deux successeurs indépendants ne signifient pas que les deux sont requis.
11. **Cycle de vie.** Conserver indépendants succession, statut commercial, archivage et validation. Signaler une succession future, un successeur archivé ou une branche ambiguë. La recherche d’une référence ancienne retrouve sa propre fiche et propose ses successeurs. Conserver les liens et codes historiques sans réattribution.
12. **Impact.** Lister les [nomenclatures](ensembles.md), besoins, listes et simulations concernés. Un remplacement déclaré ne modifie aucun contenu existant. Préparer les révisions choisies, contrôler les écarts et conserver les anciens plans. Historiser la décision et appliquer les règles de révision des fiches significativement modifiées.

## Recette fictive

- Comparer un câble parent noir de 3 m, une variante noire de 5 m et une blanche de 3 m. Détecter la collision d’une proposition noire de 300 cm avec le parent. Vérifier que la blanche de 5 m reste absente.
- Changer uniquement le SKU du câble noir de 3 m. Vérifier la recherche de l’ancien SKU sans création d’article.
- Tester une alternative exigeant un adaptateur. Vérifier que le besoin reste à couvrir et que la liste initiale est intacte.
- Enregistrer B remplace A, puis C remplace B. Refuser A remplace C. Ajouter D remplace A pour un usage distinct. Vérifier les deux branches sans archiver A ni réécrire ses anciennes compositions.
