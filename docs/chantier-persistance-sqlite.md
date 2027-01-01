# Fiche de travail · abstraction de la persistance SQLite

**Périmètre validé pour 0.11.0, jalon ouvert.** Seules l’abstraction de la persistance existante et la qualification des contrats SQLite sont prévues, sans modification du schéma 16. Le nouveau référentiel commun relève du jalon suivant. Les choix techniques ci-dessous restent des propositions. Aucune implémentation engagée. Point de départ étudié à `ca81bf9`. Voir [l’audit](audit-persistance.md), [les décisions V1](architecture-referentiel-commun.md) et [le protocole de recette](protocole-recette.md).

## Résultat attendu

Permettre à un service de lire, contrôler et enregistrer une fiche par des opérations métier asynchrones, y compris les relations et le journal, sans connaître SQLite. Qualifier cette frontière sur les catalogues autonomes au schéma 16 avant de changer le modèle. Commencer par un seul parcours de lecture avant de migrer les écritures.

**Dépendances.** Conserver Node 24.24.0 via fnm, npm 11.6.2, Electron 45.8.3, TypeScript, les migrations fournies, les services de secrets et les profils de qualification. Relever révision et outils réels à l’ouverture du chantier. Utiliser exclusivement des catalogues synthétiques isolés. Capturer les réponses et erreurs métier de référence sur fixtures avant extraction, en normalisant uniquement les identifiants générés et instants non déterministes.

## Contrats proposés

Regrouper les opérations par besoin du service. Les noms illustrent les responsabilités et ne constituent ni des interfaces figées ni du SQL.

| Responsabilité          | Entrée et résultat attendus                                                                                                           | Limite                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Session de catalogue    | Lister, créer, ouvrir et fermer. Retourner une session liée à une identité de catalogue et une génération de connexion                | Vérifier le propriétaire IPC. Une réponse retardée ne doit pas changer le contexte d’une autre fenêtre         |
| Lecture métier          | Lire une projection cohérente, l’historique d’une fiche ou les résultats d’une recherche ordonnée                                     | Préserver `Snapshot` et les filtres actuels pour la transition. Prévoir ensuite lectures ciblées et pagination |
| Écriture métier         | Appliquer une commande avec identité d’opération, révision attendue, données et motif. Retourner identifiants et révisions confirmées | Valider de nouveau les préconditions en transaction. Préserver les erreurs exploitables et le brouillon        |
| Unité de travail        | Exécuter un ensemble borné de lectures et mutations sur la même session transactionnelle. Renvoyer le résultat après commit           | Un seul propriétaire de transaction. Aucun handle, SQL, curseur ou erreur pilote hors adaptateur               |
| Opérations spécialisées | Préparer une image, lire une preuve, enregistrer une décision ou une génération, sauvegarder et restaurer                             | Isoler les ressources non transactionnelles. Ne pas imposer à chaque service toute l’interface du dépôt        |

**Choix recommandé pour commencer.** Exposer une promesse par opération métier complète. Avec `DatabaseSync`, exécuter le bloc SQL local de façon synchrone et bornée derrière cette frontière, puis résoudre la promesse. Une commande composée reçoit les changements et préconditions nécessaires en une fois. La validation métier pure reste réutilisable dans l’unité de travail. Un adaptateur serveur pourra attendre ses opérations sur une connexion réservée. Si des callbacks asynchrones deviennent nécessaires côté SQLite, isoler la connexion, sérialiser son accès, attendre la fin effective et interdire les opérations concurrentes sur le même handle. Une promesse ne rend pas les E/S locales non bloquantes. Mesurer les blocages avant d’envisager un worker.

### Exemple de contrat à éprouver

Une commande d’enregistrement porte l’identité du catalogue et de l’article, la révision lue, l’identifiant du changement, les modifications et, si nécessaire, les liens avec leurs révisions et celles des extrémités. Le service vérifie la forme, puis demande à l’adaptateur une unité de travail exclusive. Relire les données indispensables, appliquer les règles et enregistrer ensemble fiche, liens, index et journal. Retourner les identités et révisions touchées seulement après confirmation, puis rafraîchir les projections concernées. En cas de conflit, exposer au service la portée, la révision attendue et celle observée, sans divulguer SQL ou données d’autres fiches. Pour un import, la transaction englobante décide seule du succès du lot.

### Trois risques à vérifier par des tests de caractérisation

1. [SQLite.transaction](../desktop/sqlite.ts) appelle `operation()`, vérifie les clés puis valide immédiatement. Une promesse rejetée plus tard arriverait après commit. De plus, `transactionDepth` appartient à l’instance. Deux commandes entrelacées pourraient partager par erreur la même transaction. Ne pas y introduire de callback asynchrone sans protocole d’exclusion.
2. [identification.save](../desktop/identification.ts) utilise un point de reprise dans une transaction externe. La branche de rejeu d’un `changeId` reconnu exécute un `ROLLBACK` global. Caractériser séparément le rejeu autonome, le rejeu dans un lot et la réutilisation avec contenu différent. Un sous-traitement ne doit jamais terminer la transaction de son appelant. La reprise sur code SQLite 5 doit rester bornée et locale.
3. [storePhoto](../desktop/image-store.ts) produit un effet sur le disque. Vérifier la compensation si l’écriture de la fiche réussit puis si celle d’une relation échoue. Ne jamais effacer un original déjà partagé. Après commit, distinguer échec de rafraîchissement et échec d’écriture pour éviter une seconde modification.

Ces risques viennent de la lecture du code. Leur reproduction dans ces combinaisons reste à effectuer.

## Progression et points de contrôle

| Lot                                    | Périmètre et fichiers                                                                                                                                                     | Critère de sortie avant extension                                                                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Caractérisation puis lecture pilote | `desktop/service.ts`, `sqlite.ts`, `search-sqlite.ts`, `main.ts`, `preload.ts`. Commencer par la recherche dans un catalogue ouvert. Garder la signature IPC publique     | Résultats, ordre et erreurs identiques. Une recherche retardée après changement de catalogue est ignorée. Aucun changement de schéma ni d’écriture métier                 |
| 2. Sessions et projections             | Ouverture, `state`, `notify`, `sheets`, `exchanges`, `guard`, `registry.ts`, `journal.ts`. Réutiliser la langue déjà connue à la fermeture                                | Deux fiches indépendantes, restauration et changement de sélection sans fuite. Aucune attente réseau dans un événement synchrone de fermeture                             |
| 3. Écriture pilote                     | `Service.update`, `identification.ts`, `SQLite.saveRelationships`, `catalog-items.ts`, `image-store.ts`. Séparer règles, commande atomique et lignes SQL                  | Révision périmée rejetée, annulation et panne entre fiche et relation sans effet partiel, rejeu contrôlé, journal unique et notifications après commit                    |
| 4. Autres écritures                    | Annuaire, dictionnaire, unités, règles, réponses, présentation, profils et imports dans `service.ts`, `registry.ts` et les stores de [l’inventaire](audit-persistance.md) | Aucun commit interne dans un lot. Prévisualisation périmée, conflit, cycle et doublon rejetés sans modifier les autres lignes                                             |
| 5. Chemins hors dépôt actuel           | `main.ts`, `enrichment-store.ts`, générations PDF, images, `catalog-backup.ts`, `migration.ts`. Isoler la construction de l’adaptateur et les opérations propres à SQLite | Plus de dépendance à la classe SQLite dans les gestionnaires métier. Le câblage, les migrations et le SQL restent côté adaptateur. Réouverture et restauration identiques |
| 6. Qualification de l’ensemble         | Tests de contrat réutilisables, régression existante, rapports et mesures                                                                                                 | Résultats comparés à la référence et écarts expliqués. Décision explicite avant tout passage au schéma commun                                                             |

Pour chaque lot, conserver un point d’entrée fonctionnel, migrer ses appelants ensemble, garder un seul chemin d’écriture et documenter les exceptions transitoires. Les tests qui examinent le SQL restent des tests de l’adaptateur. Ajouter des contrôles métier équivalents exécutables sans pilote spécifique.

## Plan d’acceptation à exécuter lors du futur chantier

- **Lecture** — `tests/search.cjs`, `registry.cjs`, `catalog.cjs` et `search-window.cjs`. Comparer les fiches par identifiant, les alias, les résultats accentués FR/EN, le scan exact et la reconstruction sans changement de révision.
- **Écriture** — `tests/history.cjs`, `catalog-items.cjs`, `image.cjs`, `csv.cjs`, `xlsx.cjs`. Injecter une erreur avant commit, une attente bloquée et un deuxième écrivain. Vérifier le résultat après réouverture, les événements, les fichiers et l’absence de faux succès. Inclure les trois pièges ci-dessus.
- **Contrats communs** — une fabrique de session isolée par cas, mêmes entrées et mêmes assertions métier sur résultats, données persistées, erreurs, délais et annulation. Commencer sur SQLite. Garder les contrôles physiques propres à chaque moteur en complément. Un double différant une réponse vérifie l’ordre des opérations, sans valoir qualification PostgreSQL.
- **Intégrité** — `tests/migration.cjs`, `schema-v3.cjs`, `catalog-backup.cjs`, `nomenclature.cjs` et `answers.cjs`. Conserver compatibilité du schéma 16, sauvegarde vérifiable et preuves historiques. Vérifier l’impédance et les conversions.
- **Contrôles proposés en fin de jalon** — après les contrôles ciblés, exécuter `npm test`, `npm run build`, `npm run test:ui:all` puis `npm run recette:auto` avec fournisseurs simulés. Vérifier isolation, conflits, publication, captures ciblées et conservation du brouillon. Comparer temps de lecture et d’écriture, volume IPC et mémoire à données, profils et machine constants. Documenter les écarts significatifs avant validation.

## Retour arrière et exclusions

Si un contrat diverge, si une écriture est partielle, si une révision est perdue ou si l’isolation échoue, interrompre l’extension. Revenir au dernier lot validé sur un profil de test distinct, conserver les preuves, rouvrir une copie témoin au schéma 16 et comparer journaux et intégrité. Aucun changement de données ne doit être nécessaire pour revenir à l’adaptateur antérieur.

Sont exclus de 0.11.0 le nouveau schéma, la reprise des catalogues historiques, PostgreSQL et tout accès au serveur local, les pilotes, ORM ou nouvelles dépendances, le stockage partagé, les nouveaux menus, ODS, la refonte des échanges, les fonctionnalités produit et la distribution.
