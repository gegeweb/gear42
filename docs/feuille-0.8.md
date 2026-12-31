# Gear42 0.8.0 — Sauvegarde vérifiable et restauration locale

**État :** validée localement après 0.7.0. Le paquet et le lockfile sont en 0.8.0 ; la clôture est enregistrée par commit local et tag annoté `v0.8.0`, sans publication distante.

## But et dépendances

Permettre de sauvegarder un catalogue complet, d’en vérifier les données avant import et de restaurer cette copie comme un nouveau catalogue. La sauvegarde contient la base SQLite et le dossier `media/`. La restauration ne remplace jamais un catalogue existant. Les formats d’échange CSV/XLSX ne sont pas des sauvegardes.

Le jalon dépend de SQLite et du format d’articles versionné au schéma 13, du stockage de médias local et des migrations transactionnelles 1→13. Il n’ajoute pas de schéma SQLite. Une base plus ancienne est d’abord migrée par le chemin normal avant sa sauvegarde ; une sauvegarde d’un schéma futur est refusée.

## Étapes et critères d’acceptation

### 1. Format de sauvegarde

- Définir `gear42.catalog-backup/1` et un manifeste JSON borné avec identifiant d’origine, nom, date UTC, version du format, version de l’application, version SQLite et liste des fichiers, tailles et SHA-256.
- Stocker `catalog.sqlite`, les fichiers relatifs de `media/` et `manifest.json`. Interdire chemins absolus, composants `..`, liens symboliques, fichiers spéciaux et doublons.
- Produire une vue SQLite cohérente en utilisant l’API sérialisée du dépôt, puis copier les médias pendant une opération synchrone qui ne laisse pas passer une autre écriture du processus principal.
- Écrire dans un dossier temporaire voisin, vérifier chaque fichier, écrire le manifeste en dernier et renommer atomiquement vers un nouveau dossier. Nettoyer le temporaire en cas d’erreur.
- **Acceptation :** la source reste inchangée et ouverte ; la sauvegarde réouvre avec le même nom, articles, relations, profils, révisions et médias ; deux sauvegardes n’écrasent rien.

### 2. Vérification intégrale

- Lire et valider le manifeste avant toute écriture. Vérifier la liste exacte des fichiers, leur taille et leur empreinte.
- Ouvrir la base en lecture seule et vérifier `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, version 13 et cohérence du nom de catalogue.
- Rejeter une sauvegarde tronquée, altérée, mal formée, avec liens ou entrées supplémentaires, schéma futur ou répertoire de sauvegarde incorrect.
- Ne jamais exécuter SQL provenant du manifeste et ne jamais suivre un chemin qu’il fournit sans validation.
- **Acceptation :** un rapport distingue sauvegarde conforme et motif de refus ; les vérifications ne modifient pas la sauvegarde ni la base active.

### 3. Restauration non destructive

- Copier la sauvegarde validée sous un nouvel UUID de répertoire dans `userData/catalogs`, dans un répertoire temporaire non listable.
- Revérifier la copie, puis la déplacer atomiquement vers son identifiant final. Ne jamais remplacer ni fusionner le catalogue source ou une destination existante.
- Ouvrir le nouveau catalogue par le service existant et confirmer ses médias, journaux, relations, configurations et profils.
- Annuler entièrement l’opération si une copie, validation ou ouverture échoue ; ne conserver aucun dossier partiel visible comme catalogue.
- **Acceptation :** l’original et sa révision restent inchangés ; le nouveau catalogue apparaît séparément et peut être modifié indépendamment.

### 4. Parcours utilisateur et architecture

- Ajouter à la fenêtre principale les commandes Sauvegarder et Restaurer, accessibles uniquement avec un catalogue actif.
- Confier les dialogues système et le système de fichiers au processus principal. Le rendu ne reçoit aucun chemin arbitraire et n’accède ni aux fichiers ni à SQL.
- Afficher l’annulation sans erreur et distinguer sauvegarde terminée, sauvegarde refusée, restauration terminée et restauration refusée.
- Mettre à jour README et architecture avec le format, la procédure et les limites.
- **Acceptation :** parcours français/anglais, réouverture et validation des états d’erreur en catalogue temporaire.

### 5. Recette et non-régression

- Tester sauvegarde et restauration avec profils, relation, journal et média ; deux catalogues isolés et indépendants.
- Tester altération d’un fichier, manifeste invalide, chemin traversant, lien symbolique, schéma futur, clé étrangère fautive, disque/écriture refusée et collision de destination.
- Injecter une interruption entre préparation et renommage et vérifier qu’aucun catalogue partiel n’est listé.
- Rejouer `npm run build`, `npm test` et les dix parcours Electron hors sandbox sur macOS arm64.
- Mesurer la mémoire et le temps sur fixtures de plusieurs tailles sans inclure les bases utilisateur. Documenter les tailles limites effectivement retenues.
- **Acceptation :** zéro modification de l’original durant une restauration, zéro import d’un backup invalide et aucun nouveau défaut dans les parcours 0.7.

## Hors périmètre et décisions différées

- Pas de chiffrement, synchronisation réseau, sauvegarde automatique planifiée, rotation, sauvegarde incrémentale ou restauration par-dessus une base existante.
- Pas de promesse de support Windows/Linux dans ce jalon ; ces systèmes restent à qualifier en 0.9.
- Le bundle Vite supérieur à 500 kB reste une dette mesurée, sans optimisation avant données de performance.
- Aucun push, déploiement ou publication distante.

## Recette 0.8.0 · validation locale

- `npm test` : 131 tests métier réussis, dont deux tests de sauvegarde/restauration couvrant profils logistiques, configurations/pesées, relation et journal, indépendance du catalogue, altération, manifeste invalide, chemin traversant, lien symbolique, schéma futur, clés étrangères, collisions de sauvegarde et refus d’écriture.
- `npm run build` : réussi. Les dix parcours Electron (général, recherche, articles, technique, PDF, produit, planificateur, sauvegarde, image et CSV) passent sur macOS arm64, avec profils temporaires.
- Le parcours de sauvegarde/restauration vérifie aussi les libellés français et anglais, l’annulation sans alerte et les messages des erreurs d’écriture et de sauvegarde invalide.
- Les imports et exports CSV/XLSX se lancent depuis **Fichier** dans une fenêtre séparée. Le parcours CSV vérifie les quatre commandes directes, les dialogues, l’aperçu, l’application et les échanges complets.
- Les fixtures fictives de média de 1, 16 et 64 Mio ont été sauvegardées en 7, 33 et 100 ms. Le pic RSS observé au-dessus du processus de base est de 7 760 à 7 776 Kio. Les tailles maximales implémentées restent 10 Gio cumulés et 10 000 fichiers ; elles n’ont pas été testées à leur limite. Aucun catalogue utilisateur n’a servi aux mesures.
- Vérification du rendu À propos : la version suit maintenant `app.getVersion()` via IPC limité à la fenêtre principale ; le parcours général avait révélé l’ancien texte figé à 0.6.0. Le parcours final confirme 0.8.0.
- Prettier et `git diff --check` passent. Vite signale toujours un bundle principal de 542 kB minifiés ; l’optimisation reste reportée jusqu’aux mesures de distribution et de parcours.

Le format n’ajoute aucune migration SQLite : schéma 13 conservé. La restauration vérifie la copie avant renommage atomique vers un nouvel UUID et laisse la base d’origine inchangée. Les tests injectent un échec pendant la copie des médias et vérifient le nettoyage du temporaire ; les scénarios d’interruption matérielle et de panne système ne constituent pas une garantie de durabilité après perte d’alimentation.
