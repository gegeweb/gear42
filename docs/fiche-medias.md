# Fiche article · Documentation et Médias et documents

La [navigation dans la médiathèque](navigation-mediatheque.md) et les [six rubriques](medias-documents.md) sont validées. Les huit principes de présentation sont validés. La fiche est désormais une fenêtre indépendante, non modale.

## Huit principes validés

1. **Même emplacement, deux modes.** Conserver « Documentation » en consultation et « Médias et documents » en modification. Reprendre le cadre d’[Associations](gestion-associations.md), avec en-tête, onglets et pied de fiche fixes. Seul le contenu défile. En lecture, masquer les rubriques sans contenu accessible et l’onglet entier si nécessaire. Une référence accessible dont le fichier manque reste visible avec son diagnostic. En édition, proposer les six rubriques même vides, y compris pour un article immatériel.

2. **Synthèse et recherche.** En tête du contenu, afficher le nombre de ressources distinctes accessibles, les ressources à vérifier et les indisponibles. Les indicateurs d’alerte filtrent les résultats. En dessous, proposer recherche, type, langue, filtres complémentaires de disponibilité et diffusion, réinitialisation, dépliage global et historique. Rechercher aussi les rôles et références documentaires. Avec un filtre, afficher le nombre de résultats sur le total. Un résultat vide propose « Effacer les filtres » sans masquer l’onglet. Appliquer les habilitations avant tout calcul.

3. **Rubriques repliables.** Conserver l’ordre du tableau. À la première visite, ouvrir les deux premières rubriques renseignées, puis mémoriser les choix par article pendant la consultation et l’édition. Chaque en-tête affiche titre, nombre de ressources distinctes dans la rubrique et alertes éventuelles. Une même notice citée comme preuve peut figurer dans deux rubriques et ne compter qu’une fois au total. Un accès contextuel déplie la bonne rubrique et révèle le passage visé, en conservant les filtres à rétablir au retour.

4. **Galerie et listes adaptées.** Réserver la grille de vignettes aux images. Marquer le visuel principal par une étoile avec libellé et distinguer son statut de sa position. Présenter les autres ressources en lignes compactes, avec petit aperçu lorsque pertinent. Afficher titre, information métier prioritaire, disponibilité et diffusion. Distinguer « Interne » de « Public autorisé » et du choix effectif pour une publication. Afficher la confidentialité si applicable. Reporter les détails secondaires dans le dépliage sur les petites largeurs.

5. **Aperçu et détail.** Le titre ou la vignette ouvre l’aperçu dans la fenêtre de la fiche. Le chevron déplie sous la ligne les informations de version, source, droits, usages autorisés et actions. Pour un élément sans lecteur, présenter ses informations et une ouverture externe explicite si disponible. Depuis un justificatif, cibler la version et la page, zone ou séquence citée. « Voir dans la médiathèque » suit le parcours validé. Retour restitue position, sélection et focus. Arrêter la lecture audio ou vidéo à la fermeture de l’aperçu.

6. **Ajout et modification.** Afficher « + Ajouter » en tête et dans chaque rubrique en édition. Ouvrir dans le flux un sélecteur temporaire préfiltré permettant de réutiliser, importer, référencer ou lier une URL. Permettre le choix multiple, puis régler rôle, version, langue, légende et diffusion selon le type. « Ajouter au brouillon » et « Annuler cet ajout » agissent localement. Pour une ressource existante, distinguer les paramètres propres à l’article de l’accès à la ressource partagée. « Retirer de la fiche » précise les usages conservés et ne propose aucune purge.

7. **Brouillon et alertes.** Réserver au pied commun les modifications, blocages et accès aux impacts. Une ressource indisponible ne bloque pas à elle seule l’enregistrement d’un brouillon. Distinguer les exigences de validation et celles de publication. Signaler les effets sur le statut avant confirmation. Seul « Enregistrer » applique les modifications de la fiche. En cas d’annulation, restaurer ordre, étoile et liens initiaux. Après retrait du dernier contenu accessible, revenir à Vue d’ensemble si l’onglet disparaît en lecture.

8. **Lisibilité et clavier.** Conserver les thèmes sombre, clair et système, l’accent orange pour les actions et sélections, et les libellés français et anglais. Doubler les symboles d’état d’un texte accessible. Autoriser les déplacements de vignettes au clavier. Répartir les commandes sur plusieurs lignes avant tout débordement horizontal. Échap ferme d’abord l’aperçu ou le sélecteur actif sans annuler le brouillon de la fiche. Prévenir avant perte de saisie locale.

## Contenu prioritaire des six rubriques

| Rubrique | Visible au premier niveau | Dans le détail |
| --- | --- | --- |
| Photos et illustrations | Vignette, étoile, rôle, diffusion | Galerie, ordre, cadrage, légende, texte alternatif et crédit |
| Documents techniques | Type, titre, langues, révision, état | Éditions, historique, échéances et accès à la page |
| Plans et fichiers techniques | Format, usage, environnement et compatibilité | Versions, dépendances, limites et essais |
| Audio et vidéo | Vignette, titre, durée, langue et source | Lecteur, chapitres, extraits et sous-titres |
| Logiciels et micrologiciels | Produit, composant, plateforme, version et recommandation contextualisée | Prérequis, parcours de mise à jour et licences |
| Justificatifs et documents internes | Type, date, confidentialité et points à revoir | Mesures, valeurs justifiées, repères et annotations accessibles |

## Recette proposée pour le prototype

- Sur une fiche fictive avec trois images, deux documents, un plan, une vidéo, un logiciel et deux justificatifs dont une notice déjà comptée, vérifier neuf ressources distinctes pour dix entrées. Restreindre l’accès à un rapport et contrôler les compteurs avant recherche.
- Ouvrir une preuve depuis Technique, revenir au même champ, puis rechercher une langue absente dans Documentation et effacer le filtre.
- Changer le visuel principal, déplacer une photo, ajouter un document puis annuler. Vérifier la restitution des liens et du visuel d’origine.
- Sur une licence sans ressource, vérifier l’absence de l’onglet en lecture, les six rubriques en édition puis le retour après retrait du dernier lien. Vérifier les libellés anglais, les deux palettes et la navigation au clavier.

Les fichiers, droits, contrôles et lecteurs spécialisés seront simulés en 0.2. La gestion effective est prévue en 0.5. La maquette de la fiche ne nécessite pas de réaliser l’espace complet de la médiathèque.


## Périmètre de la maquette 0.2 à examiner

Ouvrir la X8 et une seconde référence en parallèle. Le catalogue reste utilisable. Ouvrir à nouveau une référence déjà affichée ramène sa fenêtre au premier plan. La fiche reste liée à son catalogue d’origine. La commande « Fenêtre → Afficher le catalogue » permet de revenir au catalogue.

La X8 présente neuf ressources pour dix utilisations, dont le manuel également cité comme preuve. Les vignettes sont des illustrations fictives. Tester recherche, alertes, simulation d’accès limité en lecture, sélection multiple, ordre, cadrage simplifié, étoile, légendes, révision du manuel, chapitres et historique. La simulation d’accès limité masque le rapport de pesée en lecture. Elle ne constitue pas un contrôle d’accès.

L’import, les sources externes, les aperçus, les lectures et la vue de médiathèque sont simulés. Le sélecteur propose des exemples prédéfinis et les paramètres se règlent ensuite sur les liens du brouillon. Le retour depuis Technique à un passage précis, les règles de diffusion complètes et l’espace de gestion global restent à développer. Les modifications de médias enregistrées survivent à la fermeture de la fiche dans la session courante. Aucun média utilisateur ni fichier SQLite supplémentaire n’est créé.
