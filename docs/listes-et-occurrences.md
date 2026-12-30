# Listes partagées et occurrences · Gear42 0.3

## Choisir une représentation

Le [dictionnaire](dictionnaire.md) prévoit déjà les choix dans une liste, les valeurs multiples et les composés répétables. Les modalités qui dépassent les principes validés restent proposées. Les exemples sont fictifs.

| Question | Configuration | Exemple |
|---|---|---|
| Quelles réponses sont autorisées ? | Liste partagée | Types de connecteurs |
| Combien de réponses l’article accepte-t-il ? | Valeur unique ou multiple | Plusieurs protocoles de commande |
| Quelles réponses doivent rester ensemble ? | Composé simple ou répétable | Sens, connecteur et quantité sur une même ligne |

Un groupe organise les champs de l’écran. Un composé lie des valeurs au sein d’une occurrence. Une liste est réutilisable dans un champ simple ou dans une colonne d’un composé.

## 1. Listes de valeurs partagées · Dix principes validés

1. Centraliser les listes dans chaque catalogue.
2. Identifier chaque liste et chaque option par un UUID stable.
3. Gérer les libellés multilingues et leurs états de traduction.
4. Fournir des codes courts et des synonymes pour la recherche et les imports.
5. Distinguer les listes fermées des listes extensibles.
6. Autoriser la création explicite depuis la fiche pour les listes extensibles.
7. Restreindre les choix par propriété ou par famille sans recopier la liste.
8. Préserver les valeurs existantes quand une option devient indisponible.
9. Permettre l’archivage des options et la fusion contrôlée des doublons.
10. Analyser les propriétés et articles concernés avant une modification collective.

### Exemple de définition

Chaque catalogue gère ses listes. Chaque liste et chaque option possèdent un UUID stable, un code lisible unique dans leur périmètre, un libellé de référence, des traductions et un état actif ou archivé. L’ordre par défaut est configurable. Les synonymes par langue facilitent la recherche et la correspondance des imports sans créer de nouvelles options.

| Code d’option | Français | Anglais | Alias de recherche proposé |
|---|---|---|---|
| XLR3 | XLR 3 broches | 3-pin XLR | XLR3 |
| XLR5 | XLR 5 broches | 5-pin XLR | XLR5 |
| JACK635 | Jack 6,35 mm | 6.35 mm jack | Jack 6.35 |

La propriété choisit une liste. Une règle de propriété ou de famille peut restreindre les options disponibles sans recopier la liste. Une option exclue par une nouvelle règle reste visible sur les anciennes fiches avec un avertissement. La langue modifie le libellé affiché, jamais l’identité de l’option.

### Modes validés et modalités proposées

- **Fermée** — choisir une option active. Pour un import inconnu, conserver la valeur source en attente de rapprochement.
- **Extensible** — autoriser en plus la création explicite d’une option commune depuis la fiche, après recherche de doublons et confirmation de sa portée.

Proposition de réglage initial — utiliser une liste fermée par défaut. Éviter la création implicite d’options lors d’une frappe ou d’un import. Prévoir une prévisualisation des usages avant fusion. Une fusion doit préserver les liens, l’historique et les occurrences distinctes. Archiver une option utilisée la retire des nouvelles sélections sans effacer les valeurs existantes.

## Douze principes validés pour la version 0.3

1. Configurer la multiplicité selon le type de propriété.
2. Configurer un minimum conditionnel et un maximum d’occurrences.
3. Conserver pour chaque occurrence son UUID stable, son ordre, sa provenance et son historique.
4. Adapter le contrôle des doublons au type et comparer les mesures en unités normalisées.
5. Réutiliser les définitions du dictionnaire avec des rôles propres au composé.
6. Autoriser les composés simples ou répétables et configurer les exigences par sous-propriété.
7. Afficher un tableau compact ou des fiches dépliables.
8. Permettre l’ajout, la duplication, le déplacement, le retrait et le verrouillage des occurrences.
9. Configurer une clé d’unicité et choisir entre contrôle désactivé, avertissement et blocage.
10. Limiter la composition à un niveau en 0.3 et prévoir son évolution.
11. Appliquer les critères liés à une même occurrence et distinguer ce mode de recherche des agrégations.
12. Configurer la restitution dans les publications, les KPI, les propriétés calculées et les champs dynamiques.

## 2. Propriétés multiples · Détails

Définir un maximum d’occurrences par propriété, égal à un, borné ou sans plafond métier. L’exigence héritée indique si une réponse est obligatoire. Proposer un minimum conditionnel pour les propriétés qui nécessitent plusieurs réponses dès qu’elles sont renseignées. Une fiche incomplète peut rester en brouillon.

- Pour un choix multiple, afficher des étiquettes avec recherche. Empêcher de sélectionner deux fois le même UUID d’option.
- Pour des mesures, afficher une ligne par occurrence avec ses unités, opérateurs, tolérances et source. Comparer les valeurs normalisées avant de signaler un doublon. Une valeur de 48 kHz et une de 48 000 Hz sont équivalentes. Ne pas fusionner automatiquement des mesures documentées séparément.
- Conserver l’ordre propre à l’article entre langues et publications. L’ordre de la liste de choix ne doit pas réordonner les valeurs déjà saisies.
- Proposer les filtres « au moins une », « toutes les valeurs demandées » et « aucune des valeurs demandées ». Traiter l’absence séparément pour éviter qu’un article non documenté réponde à un filtre d’exclusion.

Exemple — une interface propose 44,1 kHz, 48 kHz et 96 kHz. Trois valeurs discrètes ne signifient pas que toutes les fréquences intermédiaires sont disponibles. Une recherche de 50 kHz ne doit pas retenir cet article.

### Nombre de valeurs et complétude

Exemple fictif avec un minimum de deux valeurs si la propriété est renseignée et un maximum de quatre. Le minimum conditionnel ne rend pas obligatoire une propriété facultative.

| Saisie | Propriété facultative | Propriété obligatoire |
|---|---|---|
| Aucune valeur | Absence admise | Manquante |
| Une valeur | Incomplète | Incomplète |
| Deux à quatre valeurs valides | Complète | Complète |
| Cinquième valeur | Refuser l’ajout et indiquer le maximum | Même comportement |

Si une règle plus restrictive est appliquée après coup, conserver les valeurs excédentaires, les signaler et demander une correction explicite. Compter une plage ou une valeur avec tolérance comme une seule occurrence. Ne pas compter les traductions comme des occurrences supplémentaires.

### Identité et doublons

Attribuer à chaque occurrence un UUID indépendant de sa position. Conserver ses justificatifs et ses traductions lors d’un déplacement. Pour les nombres, comparer la forme, les opérateurs, les bornes, les tolérances et les valeurs normalisées. Une approximation de 48 kHz ne se confond pas avec une valeur déclarée de 48 kHz. Pour le texte, proposer un avertissement après normalisation des espaces sans réécriture automatique.

Pour les choix, proposer aussi « exactement cet ensemble », indépendant de l’ordre, et les filtres sur le nombre de valeurs. Distinguer la recherche d’un choix de la recherche d’une valeur numérique contenue dans une plage.

## 3. Propriétés composées répétables · Détails

Une définition de composé précise les sous-propriétés, leur rôle, leur ordre, leur exigence et leurs unités. Une occurrence possède son propre UUID et une position modifiable. Une duplication crée une nouvelle occurrence indépendante. Une correction de cellule ne déplace aucune autre valeur.

### Définition et saisie

Chaque colonne a un rôle stable, un libellé contextuel traduisible et une référence à une définition du dictionnaire. Une même propriété peut occuper plusieurs rôles, par exemple une fréquence de coupure basse et une fréquence de coupure haute. Deux bornes d’une même plage restent toutefois représentées par une seule propriété de forme plage.

Chaque ligne conserve son UUID, son ordre et ses sources. Un justificatif propre à une cellule précise la provenance de cette valeur. Dupliquer une ligne crée un nouvel UUID sans recopier la validation. Proposer une clé de contrôle des doublons configurable par composé, par exemple le nom du mode DMX. Ne pas fusionner automatiquement des lignes semblables.

Une ligne partielle reste visible et enregistrable en brouillon. Une occurrence est complète lorsque toutes ses cellules obligatoires applicables sont valides. Distinguer le nombre de lignes renseignées du nombre de lignes complètes. Un minimum atteint ne masque pas une ligne incomplète. Les règles de validation de la fiche restent distinctes du calcul de complétude.

### Connectique

| Sens | Connecteur | Quantité |
|---|---|---:|
| Entrée | XLR 3 broches | 16 |
| Sortie | XLR 3 broches | 8 |
| Entrée | Jack 6,35 mm | 2 |

Une recherche « Sortie », « XLR 3 broches » et « quantité ≥ 8 » doit satisfaire les trois conditions sur une seule ligne. La recherche « Sortie » et « Jack 6,35 mm » échoue. Compter trois occurrences et additionner 26 connecteurs sont deux opérations différentes.

Deux groupes de critères explicitement distincts peuvent exiger deux lignes différentes. Par exemple, rechercher au moins 16 entrées XLR et au moins 8 sorties XLR. Une recherche de quantité par ligne ne doit pas additionner deux lignes de 4 sorties pour satisfaire un seuil de 8. Prévoir une opération de somme distincte si le composé l’autorise.

### Modes DMX

| Nom du mode | Canaux | Résolution du mouvement |
|---|---:|---|
| Compact | 8 | 8 bits |
| Étendu | 16 | 16 bits |

Les modes sont alternatifs. Afficher « 8 ou 16 canaux » et ne jamais les additionner par défaut. Un filtre « au plus 10 canaux avec mouvement 16 bits » ne correspond à aucun mode.

### Édition et restitution

Proposer un tableau compact avec ajout, duplication, retrait et déplacement au clavier. Sur une fenêtre étroite, présenter une fiche repliable par occurrence avec les mêmes contrôles. Signaler les cellules obligatoires absentes sans inventer de valeur. Une ligne en cours de saisie entièrement vide ne compte pas comme réponse.

En consultation, conserver les lignes et masquer les colonnes facultatives entièrement vides. Proposer une liste ou un tableau dans les publications. Pour les KPI et champs dynamiques, proposer une liste formatée, une occurrence explicitement identifiée ou un calcul configuré. Ne jamais sélectionner arbitrairement la première ligne.

Pour la première version, proposer des sous-propriétés simples à valeur unique, y compris un choix partagé ou une mesure avec tolérance. Étudier séparément les composés imbriqués. Une relation vers une autre référence de matériel relève de l’onglet Associations.

## 4. Restitution et impact · Détails

Les champs dynamiques ciblent un UUID d’occurrence ou une sélection explicite de lignes. Après retrait d’une ligne référencée, signaler le champ manquant selon les règles de publication. Ne pas le rattacher à la ligne suivante. Pour une agrégation, exiger des unités compatibles et ne jamais remplacer une valeur absente par zéro.

Les modifications effectives de données techniques restent significatives. Proposer de traiter aussi comme significatif un changement d’ordre enregistré lorsqu’il affecte le contenu public. Un tri temporaire de l’écran ne modifie pas les données.

## Recette à prévoir

1. Réutiliser la liste de connecteurs dans deux propriétés. Traduire puis archiver une option et vérifier les anciennes fiches.
2. Restreindre la liste dans une famille et vérifier que les autres familles ne changent pas.
3. Tester 48 kHz et 48 000 Hz, puis rechercher 50 kHz dans la liste discrète.
4. Tester les deux filtres de connectique et le filtre DMX avant et après permutation des lignes.
5. Dupliquer une occurrence, modifier sa quantité et vérifier que la source reste intacte. Tester une cellule obligatoire absente, zéro et faux séparément.
6. Vérifier la préservation des liens, des sources et des traductions lors d’une fusion d’options.
7. Vérifier les seuils de deux à quatre occurrences, puis abaisser le maximum sans supprimer les anciennes valeurs.
8. Vérifier que deux lignes de quatre sorties ne satisfont pas un seuil de huit par ligne. Tester séparément la somme des quantités.
9. Réordonner puis retirer une ligne référencée dans Présentation. Vérifier la stabilité du lien puis le signalement de la référence absente.
