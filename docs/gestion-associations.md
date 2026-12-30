# Associations · Cycle de vie et organisation visuelle

Les [huit principes d’organisation](associations.md) sont acquis. Les douze principes suivants sont validés pour la conception de la maquette 0.2 et les règles métier de la 0.4. Les sorties documentaires relèvent de la 0.7.

## Création et modification

1. **Identité.** Un UUID désigne le lien entre deux articles du catalogue. Conserver un seul lien actif par type et paire orientée, sans tenir compte de l’ordre pour les deux types symétriques. Afficher l’inverse depuis l’autre fiche. Conserver les quantités par ligne de nomenclature, les appartenances par besoin et les évaluations par contexte, même si elles partagent un lien.
2. **Ajout.** Choisir le rôle depuis la fiche ouverte, rechercher une cible et compléter les paramètres du type. Masquer les archives par défaut. Afficher la phrase résultante et les effets sur les deux fiches. Si le lien existe, ouvrir son détail. Si un lien retiré correspond, proposer de le rétablir après contrôle.
3. **Modification.** Conserver l’identité du lien pour les changements de paramètres. Un changement de type, de cible ou de sens fonctionnel constitue un remplacement explicite, avec retrait et création liés dans une même opération. Proposer de conserver les seuls paramètres compatibles. Déplacer une variante sans état intermédiaire à deux parents.
4. **Brouillon partagé.** Synchroniser les vues Associations et Logistique. Prévisualiser les effets avant enregistrement. Revérifier les révisions, contraintes et verrous dans la transaction commune. En cas de conflit, conserver le brouillon pour comparaison sans écriture partielle. Annuler ou revenir exactement à l’état initial ne crée aucun événement.

## Retrait et historique

5. **Portée du retrait.** Distinguer « Retirer cette ligne », « Retirer de ce groupe » et « Retirer l’association ». Montrer les usages restants, retirer uniquement l’élément choisi et permettre l’annulation avant enregistrement. Le retrait complet clôt le lien pour les deux lectures, conserve son historique et laisse les articles intacts.
6. **Analyse d’impact.** Montrer les compositions, besoins, préférences et chargements actifs concernés. Exiger une résolution des références orphelines avant enregistrement, par remplacement, retrait explicite des usages ou annulation. Permettre un besoin incomplet en brouillon en signalant le blocage de confirmation. Conserver les révisions historiques, plans et simulations enregistrés. L’archivage d’un article laisse ses liens consultables.
7. **Statuts.** Appliquer la [grille de révision](identification.md) à chaque fiche touchée. Création, retrait ou changement du sens métier partagé font repasser les deux fiches validées à « À vérifier ». Un ordre public propre à une seule fiche ne rouvre que celle-ci. Une note strictement interne ne rouvre aucune fiche. Montrer les effets par référence avant confirmation. Ne pas propager ce changement aux voisins sans impact identifié.
8. **Journal.** Inscrire un événement commun accessible depuis les deux articles avec date, auteur, rôle, origine, révisions et différences avant/après. Motif requis pour retrait complet, remplacement et restauration. Rétablir par nouvelle révision après contrôle des changements ultérieurs. Ne pas réactiver automatiquement les anciennes configurations, vérifications ou validations.

## Publication

9. **Visibilité.** Proposer « Interne » par défaut. Autoriser la publication par sens de lecture et ordonner les liens séparément pour chaque fiche. Autoriser explicitement les champs diffusables tels que titre traduit, rôle, quantité et conditions publiques. Exclure notes internes, justificatifs privés et motifs d’arbitrage. Ne pas parcourir récursivement les liens inverses.
10. **Contrôle par document.** Recontrôler à la génération la visibilité, les deux fiches validées et non archivées, les révisions et les [règles linguistiques](presentation.md). Signaler l’omission d’un lien facultatif non publiable. Bloquer le document si cette omission rendrait un élément obligatoire, une nomenclature annoncée complète ou une restriction indispensable trompeurs. Autoriser les éditions internes avec alertes. Ne jamais présenter une compatibilité en conflit comme acquise.

## Organisation visuelle

11. **Consultation.** Sous les onglets, placer le nombre de liens directs distincts et les alertes, puis recherche, filtres type et sens, commandes de dépliage et historique. Afficher dans l’ordre les six groupes validés. Distinguer le nombre de liens du nombre de lignes ou d’unités. Afficher le code, le titre, le rôle et la donnée métier prioritaire. Un chevron ouvre le détail, le titre ouvre la fiche liée. Conserver recherche, défilement et brouillon au retour. Masquer les groupes vides et l’onglet sans lien actif en lecture. Garder les retraits traçables dans le journal de la fiche.
12. **Édition.** Rendre les six groupes accessibles et proposer « + Association » en tête et dans chaque groupe. Ouvrir le formulaire dans le flux de la modale avec rôle présélectionné, recherche, paramètres, visibilité et synthèse. « Ajouter au brouillon » et « Annuler cet ajout » agissent localement. Le pied fixe de la fiche affiche modifications, blocages et accès aux impacts. Seul « Enregistrer » applique le brouillon commun. Conserver des libellés accessibles au clavier, en français et en anglais, sans dépendre de la couleur.

## Recette proposée

- Ajouter depuis une licence le lien inverse vers un appareil validé. Vérifier la phrase, les deux statuts prévus et l’absence de doublon après consultation depuis l’appareil.
- Retirer une occurrence parmi deux lignes identiques. Vérifier le maintien de la seconde ligne et de la relation, puis annuler.
- Modifier la capacité du FLY depuis Associations, contrôler Logistique, simuler un changement concurrent et vérifier que le brouillon reste disponible.
- Retirer le dernier lien, retrouver le journal, puis tenter une restauration alors qu’une variante a déjà un nouveau parent.
- Autoriser uniquement le sens matériel vers accessoire. Tester la lecture inverse, une cible archivée, une traduction obsolète en mode strict et l’absence de notes internes en sortie publique.

## Périmètre de la maquette 0.2 validée

La X8 présente onze liens fictifs couvrant les huit types. Les références supplémentaires sont des exemples intégrés au sélecteur. Leur consultation affiche une fiche synthétique et ses liens inverses dans la modale. Les anciennes références et les SKU des articles du catalogue sont recherchables. Les six groupes partagent les filtres par texte, type, sens et état.

Après ajout au brouillon, le détail permet de modifier les paramètres, les conditions, la source, la note interne et les autorisations de publication dans chaque sens. Les modifications restent annulables avant enregistrement. L’historique de session donne accès aux liens retirés. Les contrôles de doublons, du parent unique et des cycles de composition, de variante et de remplacement sont actifs.

Les trois conditionnements de démonstration de la X8 partagent capacité et préférence avec Logistique. Une capacité modifiée invalide l’utilisation de la pesée du FLY prévue pour deux X8. Choisir un autre conditionnement principal avant de retirer le principal actuel. Le lien inverse d’une licence vers un article du catalogue est également repris dans Logistique.

Les relations sont isolées par catalogue en mémoire. Aucun nouveau stockage SQLite. La vérification concurrente, les analyses d’impact exhaustives, les règles de compatibilité calculées, les nomenclatures et groupes de choix complets, la restauration de paramètres par révision et la publication réelle restent à développer. Le compteur de publication illustre les autorisations et statuts de la démo.
