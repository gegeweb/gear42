# Onglet Présentation · Gear42 0.2

## Décisions déjà validées

La désignation et le titre automatique relèvent d’Identification. Les descriptions publiques et leurs traductions participent à la validation de la fiche. Une modification significative enregistrée fait repasser une fiche validée à « À vérifier ». Un commentaire interne seul conserve la validation et ne figure jamais dans une publication publique. Seules les fiches validées et non archivées sont publiables à destination du public.

## Quatre rubriques validées

| Champ | Libellé anglais | Usage |
|---|---|---|
| Description courte | Short description | Une ou deux phrases pour l’inspecteur, une vignette ou un catalogue PDF de deux articles par page. |
| Description détaillée | Detailed description | Paragraphes sur les usages et particularités de la référence pour la vue d’ensemble et la fiche PDF A4. |
| Applications et usages | Applications and uses | Liste structurée multilingue, utilisable séparément dans les publications. |
| Commentaire interne | Internal note | Note de travail sur l’article, séparée des textes publics et des commentaires propres à une référence fournisseur. |

## Édition et champs dynamiques · Décisions validées

- **Description courte** — texte simple, compteur et longueur indicative de 250 caractères. Le dépassement déclenche un avertissement sans blocage ni troncature.
- **Description détaillée** — éditeur enrichi limité. La typographie et les couleurs relèvent des modèles de publication.
- **Commentaire interne** — éditeur enrichi simplifié, contenu séparé et exclu des publications publiques.
- **Champs dynamiques** — prise en compte dans le format de stockage dès la 0.2. Insertion et résolution des propriétés techniques en 0.3 avec le dictionnaire. Le premier périmètre proposé est la description détaillée.

Le [format rédactionnel](architecture.md#format-rédactionnel-version-1--préparation-en-02) distingue le texte saisi des références de propriétés. Par exemple, pour la X8, la phrase « Impédance nominale de **8 Ω**. » contient une référence à la propriété entre le texte introductif et le point final. Si la propriété change, chaque traduction qui la référence utilise la nouvelle valeur.

## Valeurs manquantes et blocs conditionnels · Décision validée

Un champ dynamique est obligatoire par défaut dans le contenu publié. Cette règle ne rend pas la propriété obligatoire dans tout le catalogue et ne bloque pas la sauvegarde du brouillon.

| Situation | Publication publique | Prévisualisation et document interne |
|---|---|---|
| Valeur présente, y compris zéro ou faux | Afficher la valeur | Afficher la valeur |
| Champ obligatoire sans valeur | Signaler la propriété et bloquer la publication concernée | Autoriser avec signalement |
| Condition de présence non satisfaite | Omettre le bloc entier | Omettre le bloc entier |
| Condition satisfaite | Contrôler les champs du bloc comme le reste du texte | Afficher le bloc et signaler les valeurs manquantes |

Exemple pour la X8 — « Cette enceinte présente une impédance de 8 Ω et un poids net de 12 kg. » La séquence « et un poids net de 12 kg » inclut son espace initial et dépend de la présence du poids net. Le point final reste hors du bloc. Sans poids renseigné, le texte devient « Cette enceinte présente une impédance de 8 Ω. » Sans impédance, la publication publique de cette description est bloquée.

## Comportement proposé

Les quatre rubriques seraient facultatives. Conserver la description existante comme description détaillée. Éviter de générer la description courte par troncature. En son absence, utiliser la désignation dans les formats compacts, sans la répéter si elle est déjà affichée. Les valeurs techniques structurées restent gérées dans Technique et Logistique.

## Exemple de rédaction pour la X8

- **Désignation dans Identification** — Enceinte coaxiale passive 8 pouces.
- **Description courte** — Enceinte compacte pour la diffusion de proximité et les retours de scène.
- **Description détaillée** — En diffusion de proximité, la X8 peut compléter la couverture d’une zone du public. Posée au sol, elle sert de retour de scène pour les artistes.
- **Applications et usages** — Retour de scène, diffusion de proximité, renfort de diffusion.
- **Commentaire interne fictif** — Vérifier les droits de la photographie avant de préparer la prochaine édition du catalogue.

## Applications et usages · Décision validée

Chaque usage forme une entrée distincte. Un modèle de publication peut ainsi afficher les usages dans une liste à puces sans extraire du texte de la description détaillée.

Une même liste peut combiner des usages du référentiel multilingue commun au catalogue et des usages personnalisés propres à l’article. Un usage partagé conserve les mêmes traductions sur toutes les fiches qui le sélectionnent. Une formulation locale reste indépendante. Retirer un usage de la fiche conserve l’entrée partagée dans le référentiel.

Chaque article définit son propre ordre d’affichage. Toute modification effective enregistrée est significative, y compris un simple changement d’ordre, un ajout, un retrait, un remplacement ou une modification de libellé ou de traduction. Une modification locale ne concerne que l’article édité. Si un libellé partagé change, chaque fiche validée qui l’utilise repasse à « À vérifier ». Les brouillons restent des brouillons.

Les usages décrivent ce que permet le matériel. Leur sélection ne change ni les familles ni les propriétés héritées.

## Suivi des traductions par contenu · Décision validée

Suivre séparément chaque langue cible pour la description courte, la description détaillée et chaque libellé d’usage. Pour un usage partagé, le suivi appartient à l’entrée du référentiel. Le commentaire interne reste hors de ce suivi.

| État | Anglais | Signification |
|---|---|---|
| Absente | Missing | Aucun texte traduit. Une valeur de repli ne crée pas de traduction. |
| En cours | In progress | Traduction commencée ou reprise, en attente de confirmation. |
| À actualiser | Needs update | Le contenu de référence a changé depuis la dernière saisie ou confirmation de la traduction. |
| À jour | Up to date | Traduction confirmée pour la version actuelle du contenu de référence. |

Après enregistrement d’une modification effective du texte de référence, signaler automatiquement « À actualiser » pour les traductions existantes du seul contenu concerné. Préserver intégralement le texte traduit et sa mise en forme, y compris les travaux en cours. Une traduction absente reste absente. Une annulation ou un enregistrement sans changement ne modifie aucun état.

Exemple — après modification de la description détaillée française, sa traduction anglaise reste consultable et passe à « À actualiser ». La description courte anglaise et les libellés d’usage conservent leurs états respectifs. Le suivi linguistique reste indépendant de la validation de la fiche.

## Publication multilingue · Décision validée

Le mode standard est le choix par défaut. Le mode strict garantit que tous les contenus traduisibles utilisés pour une langue de sortie sont disponibles dans cette langue. Pour une sortie dans la langue de référence, utiliser directement les contenus de référence.

| Traduction demandée pour un contenu publié | Standard | Strict |
|---|---|---|
| À jour | Utiliser la traduction | Utiliser la traduction |
| Absente, en cours ou à actualiser | Signaler le repli et utiliser le texte de référence après confirmation | Bloquer la génération du document concerné |

En mode standard, présenter avant génération un rapport des replis par article, contenu, langue et état. La confirmation vaut pour la génération en cours. Elle ne modifie ni les traductions ni leur état. En mode strict, aucun repli linguistique n’est autorisé.

Limiter le contrôle aux contenus réellement utilisés par le modèle. Une description détaillée absente du modèle ou un bloc conditionnel masqué ne peut pas bloquer la publication. Les critères de validation, d’archivage et de présence des valeurs dynamiques restent applicables dans les deux modes.

## Proposition d’interface

Proposer le choix du mode dans le profil de publication et permettre un changement ponctuel avant génération.

Afficher un état textuel près de chaque contenu traduit. Proposer « Confirmer la traduction » pour valider la correspondance avec le texte source, y compris si la traduction reste correcte sans retouche.

Conserver le même ordre dans toutes les langues d’un article. Appliquer la règle du mode choisi à chaque entrée publiée. Avant de modifier un libellé partagé, indiquer le nombre de fiches validées qui devront être revues.

Conserver la même modale. Afficher le choix de la langue de rédaction au-dessus des deux descriptions et de la liste des usages. Prévoir des commandes pour ajouter, déplacer et retirer un usage. Séparer le commentaire interne dans une rubrique repliable avec la mention « Exclu des publications publiques ». Préserver les brouillons lors des changements de langue et d’onglet.

En édition, signaler une traduction manquante sans remplir son champ. Conserver le commentaire interne dans sa langue de saisie.

En consultation, intégrer les descriptions et les usages dans Vue d’ensemble. Masquer les rubriques vides. Proposer le commentaire dans un bloc interne distinct, replié par défaut.

## Vérifications à prévoir

- Tester les quatre états en anglais pour un catalogue de référence française. En standard, vérifier le rapport, l’annulation et la confirmation du repli. En strict, vérifier le blocage des trois états autres que « À jour ».
- Exclure du modèle la seule rubrique non traduite et vérifier que le mode strict autorise la sortie. Vérifier également une sortie en langue de référence.
- Vérifier que la confirmation d’un repli ne rend pas publiable une fiche archivée, non validée ou dont le texte de référence contient un champ dynamique obligatoire sans valeur.
- Modifier seulement la description détaillée de référence et vérifier la conservation du document traduit, de ses liens et de ses champs dynamiques. Contrôler que les autres contenus restent inchangés.
- Modifier la source pendant une traduction en cours. Vérifier le signalement, la conservation de la saisie et le maintien de l’état « Absente » pour une autre langue sans traduction.
- Confirmer une traduction sans retouche, puis vérifier qu’une nouvelle modification de la source la signale de nouveau. Contrôler qu’une annulation et un enregistrement à l’identique n’ont aucun effet.
- Saisir 251 caractères dans la description courte, enregistrer puis vérifier la conservation du dernier caractère.
- En 0.3, modifier une valeur technique puis renommer la propriété. Vérifier la résolution du même champ en français et en anglais, sans altérer la mise en forme ni les textes enregistrés.
- Vérifier que la condition de présence est satisfaite pour zéro et faux. Vérifier qu’une valeur absente supprime le fragment conditionnel, espaces et ponctuation associés compris.
- Vérifier qu’un champ obligatoire manquant dans un bloc affiché bloque la sortie publique, mais laisse la prévisualisation et la sortie interne accessibles avec signalement. Masquer le bloc et vérifier que ce champ ne bloque plus la sortie.
- Tester une valeur absente, zéro et faux séparément. Vérifier qu’aucun identifiant technique ne se retrouve dans le document public.
- Inverser deux usages d’une fiche validée. Vérifier le retour à « À vérifier » et la stabilité de l’ordre et du statut des autres fiches. Rétablir l’ordre initial avant enregistrement dans un second essai et vérifier que la validation est conservée.
- Modifier la traduction d’un usage partagé par deux fiches validées et un brouillon. Vérifier que seules les deux fiches validées changent de statut et qu’une fiche utilisant un texte local identique reste intacte.
- Publier la liste des usages sans la description détaillée, puis vérifier l’ordre et la correspondance des traductions après déplacement d’une entrée.
- Retirer un usage partagé d’un article et vérifier que les autres fiches le conservent. Vérifier qu’un usage local ne se propage pas.
- Vérifier les cas sans description, avec une seule et avec les deux, sans répétition du titre ni de la désignation.
- Modifier une traduction et changer d’onglet avant enregistrement. Vérifier la conservation du brouillon puis le retour à « À vérifier ».
- Modifier uniquement le commentaire interne. Vérifier que la fiche reste validée et qu’aucune version publique ne contient cette note.
- Vérifier la conservation intégrale du texte existant lors du passage à deux descriptions.

## Maquette interactive 0.2.0 · Validée

Le [parcours de démonstration](../README.md#essayer-la-maquette-présentation) utilise le français comme langue de référence. Les descriptions, traductions, usages et commentaires internes sont conservés dans le [schéma 3](presentation-0.2.md). Une nouvelle démo fournit six usages communs bilingues. Le référentiel est propre au catalogue. L’ordre se règle par les boutons de déplacement. Les usages personnalisés peuvent être traduits séparément.

La simulation 0.3 résout l’impédance et le poids net de la fiche en cours. Les mentions facultatives utilisent un fragment prédéfini. La simulation 0.7 contrôle les contenus de Présentation d’une seule fiche et exclut le commentaire interne. Elle ne constitue pas un contrôle de toutes les rubriques du catalogue.

Le test Electron couvre notamment la conservation du commentaire en gras après redémarrage, la stabilité de la validation, les états linguistiques, la confirmation du repli, le blocage strict, le seuil de 250 caractères, l’ajout et le déplacement des usages, les valeurs absentes et zéro, ainsi que l’affichage en thème clair et sombre.

## Revue du schéma 3

La [proposition de stockage de Présentation](presentation-0.2.md) détaille les six tables, les états calculés et la préparation des références dynamiques.
