# Revue de la fiche article · 0.2.0-dev.0

Les six maquettes et les fenêtres indépendantes sont validées par Gérald Niel. Cette revue concerne le prototype local. Le périmètre de livraison reste à décider.

## Résultat principal

Lors de la recette, la fiche renommée « Test 42 » a reçu le code ENC-42 et un poids de 13,75 kg. Après fermeture complète et relance, le titre, la description française et le poids étaient présents. La fiche affichait de nouveau DEMO-001 et « Validé ». La base conserve les mesures, tandis que le code et le statut sont reconstruits à partir des exemples de session. Une fiche modifiée peut ainsi sembler validée sans décision humaine. La réouverture d’une fenêtre dans la même session ne révèle pas ce problème.

## Revue des six onglets

| Onglet | Parcours vérifié ou examiné | Limite au redémarrage |
| --- | --- | --- |
| Identification | Titre, code, doublons, statut, archivage et nature immatérielle | Seule la désignation modifiée persiste parmi les saisies de cet onglet. Le code de démonstration et la famille initiale restent en base. Les alias et le statut modifiés sont en mémoire. |
| Présentation | Traductions, usages, édition riche, aperçu, valeurs absentes et zéro | Seul le texte détaillé français modifié est enregistré, sous forme de texte résolu. Les références dynamiques et la mise en forme sont perdues. |
| Technique | Mesures, indicateurs, révisions et interactions avec Présentation | Seule l’impédance est enregistrée. Les vérifications, verrous et révisions sont simulés. |
| Logistique | Poids, conditionnements, simulation et article immatériel | Seul le poids est enregistré. Une nature immatérielle ou un conditionnement modifié ne survit pas à la session. |
| Associations | Ajout, lien inverse, remplacement, restauration et annulation | Graphe et historique en mémoire. Les contrôles complets relèvent de la 0.4. |
| Médias et documents | Recherche, compteurs, aperçu, sélection, étoile et légende | Rattachements en mémoire. Les fichiers, lecteurs et habilitations sont simulés. La médiathèque relève de la 0.5. |

## Contrôles transversaux

- Exécuter `npm test` puis `npm run test:ui` avec les [outils du projet](../README.md). Tests réussis sur des catalogues temporaires. La recette couvre la migration du schéma 1, le refus d’un schéma futur et l’isolation SQLite.
- Les six onglets d’édition tiennent à 760 × 560 et 900 × 560 en français et anglais sur les données testées. La barre d’onglets et les contenus initiaux ne débordent pas horizontalement. Les modes sombre, clair et système sont parcourus.
- Deux fiches différentes restent ouvertes pendant une modification. La seconde peut être enregistrée sans perdre le brouillon de la première. Rouvrir la même référence réactive la fenêtre existante.
- Après passage au catalogue B, une fiche ouverte dans A enregistre 13,75 kg dans A. B conserve 12 kg. Le test redémarre ensuite Electron sur le même profil temporaire.
- Les essais ne couvrent pas les autres systèmes d’exploitation, une fermeture interrompue en cours d’écriture ni tous les conflits de modification.

## Priorités proposées avant la 0.2

1. **Cohérence des enregistrements.** Conserver ensemble l’identité, la nature, le statut, l’archivage, les alias et les données de base réellement modifiées. Interdire le retour implicite à « Validé ». Vérifier le tout après relance. Distinguer visiblement les simulations restantes dans la confirmation d’enregistrement.
2. **Contenu éditorial et historique.** Persister la structure rédactionnelle et les traductions selon le format déjà défini. Garder les références de propriétés pour la 0.3. Historiser les modifications réellement enregistrées. Vérifier qu’un enregistrement dans un autre onglet ne réécrit pas le texte.
3. **Parcours du catalogue.** Terminer la création et la gestion des articles et familles, puis la recherche par désignation, code, alias et SKU prévue par la [feuille de route](../ROADMAP.md). Vérifier les vues après archivage et changement de famille.
4. **Recette de sortie.** Rejouer les tests sur une copie de catalogue antérieur, contrôler les conflits entre fenêtres et la conservation des brouillons en cas d’erreur. Maintenir les simulations des versions ultérieures identifiées comme telles.

Recommandation de revue : conserver le numéro de développement jusqu’à la vérification des données durables et du périmètre catalogue de la 0.2.
