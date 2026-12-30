# Historisation générale, transactions et restauration · Schéma 3

Les douze principes de [Présentation](presentation-0.2.md) sont validés. Les douze principes d’historisation ci-dessous sont validés. Ce protocole étend au socle durable les règles de [comparaison et restauration des valeurs techniques](historique.md). Les règles des futurs modules ne doivent pas rendre persistantes les données fictives de leurs maquettes.

## Journal commun

1. **Révision par fiche.** La création et la migration établissent la révision 1 avec l’état durable initial. Regrouper les changements effectifs des six onglets dans une seule révision par article et par opération. Une consultation, une annulation ou un retour exact à l’état initial ne produit aucune révision. La paire immuable (article_id, revision) identifie l’état dans le catalogue. Le numéro augmente d’une unité. Les révisions rédactionnelles restent indépendantes.

2. **Opération commune.** Générer un UUID change_id par sauvegarde ou lot. Une même opération peut concerner plusieurs articles, au plus une fois chacun. Relier les révisions d’un lot via ce champ. Conserver changed_at en UTC, actor comme identifiant de l’utilisateur ou du traitement local, origin, reason, significant et review_status final. Proposer les origines create, migration, edit, duplicate, validate, archive, unarchive, shared, import et restore. Distinguer une restauration de contenu d’une sortie d’archives. Une modification d’un référentiel inutilisé ne crée pas de révision d’article artificielle.

3. **Contenu du journal.** changes contient un objet JSON v1 et un tableau events non vide. À la création ou migration, conserver une image initiale complète des données durables. Ensuite, consigner les écarts typés avec cible stable, opération, valeurs avant et après et distinction entre saisie et conséquence automatique. Préserver les données de contexte des référentiels nécessaires à la comparaison, les versions de règles et les références aux preuves. Différencier valeur absente, valeur inconnue, zéro, faux et chaîne vide. Pour les listes, identifier l’élément par UUID et rôle, jamais par son seul rang. Éviter les secrets et les fichiers binaires. Le service valide les événements et les droits. SQLite vérifie l’enveloppe.

4. **Lecture et comparaison.** Donner accès au journal depuis la fiche et chaque onglet, avec filtre initial adapté. Filtrer par date, auteur, lot, origine, cible ou nature du changement. Comparer deux états, le dernier par défaut, en rejouant les événements depuis la révision initiale. Afficher les différences et proposer les étapes intermédiaires. Ne jamais fabriquer une donnée historique manquante. Filtrer les informations privées avant présentation des résultats et compteurs. Les états historiques sont consultables sans réactiver leurs anciennes règles.

## Enregistrement

5. **Transaction courte.** Préparer l’aperçu sans transaction ouverte. À la confirmation, le processus principal retrouve le catalogue de la fenêtre. L’adaptateur ouvre BEGIN IMMEDIATE, relit la fiche et les référentiels utiles, contrôle les droits, la version de départ et les prérequis. Écrire la fiche avec une condition sur UUID et révision attendue, puis son journal dans la même transaction. Vérifier qu’une seule ligne a changé. Appliquer aussi réservations, liens, révisions de traduction et index de recherche concernés. Toute erreur, y compris au COMMIT, entraîne ROLLBACK. Notifier les fenêtres uniquement après succès.

6. **Statut et intégrité.** Le service compare le résultat final à la base selon la [grille de validation](identification.md). Une modification significative d’une fiche validée impose pending_review, sans effacer last_validated_at. Un commentaire interne seul conserve le statut. SQLite vérifie la continuité des révisions ajoutées et leur correspondance avec le statut courant. Le journal est protégé contre modification et suppression ordinaires. L’adaptateur interdit les remplacements destructifs et toute écriture métier hors protocole. Les déclencheurs ne déduisent pas seuls la significativité et ne détectent pas une écriture directe dans une table fille sans journal.

7. **Lots indivisibles.** Déterminer l’ensemble des fiches touchées par un référentiel ou un lien partagé. Recevoir leurs révisions et l’état initial de la source. Vérifier à nouveau l’ensemble dans la transaction, y compris toute nouvelle fiche utilisatrice. Une différence impose de renouveler l’aperçu. Une erreur sur la dernière fiche annule les précédentes, la source et leurs journaux. Réutiliser change_id pour retrouver un résultat déjà confirmé après perte de réponse. Vérifier la concordance du lot avant de conclure à un succès antérieur.

8. **Fenêtres indépendantes.** Une seule fenêtre par couple catalogue et article. Chaque brouillon conserve sa base de départ et ses modifications locales. À réception d’une notification, rafraîchir la lecture sans perdre la sélection. En édition, signaler les changements sans remplacer le brouillon ni avancer sa révision de départ. Sur un autre article indépendant, un enregistrement ne provoque aucun conflit. Pour un élément partagé, contrôler les dépendances réellement touchées.

## Conflits et restauration

9. **Résolution explicite.** Une base occupée appelle une attente bornée puis une nouvelle tentative avec relecture. Une révision dépassée appelle une comparaison à trois colonnes entre état initial, brouillon et version enregistrée. Proposer la reprise des champs indépendants après confirmation. Toute intervention sur une même cible doit être examinée, y compris un changement suivi d’un retour à la valeur de départ. Traiter ensemble les ensembles indissociables, par exemple marque et SKU ou source et traduction. Recalculer les conséquences et revérifier la révision à la confirmation. Permettre de différer en conservant le brouillon.

10. **Restauration sélective.** Choisir la révision source et les champs, occurrences, liens ou ordres à reprendre. Présenter l’état source, l’état courant, les interventions intermédiaires et le résultat simulé. Pour compenser un lot, comparer aussi l’état immédiatement après ce lot. Ne présélectionner aucun conflit. Préserver les modifications indépendantes. Demander de terminer ou d’abandonner explicitement un brouillon avant restauration. Restaurer un libellé partagé requiert un aperçu de toutes les fiches touchées ou la création d’une copie locale.

11. **Contrôles actuels.** Revérifier identité, unicité, alias, famille, traductions, verrous, preuves et droits. Un ancien code ne peut être repris que par son propriétaire. Conserver UUID et numéro interne. Un texte restauré et différent devient une nouvelle révision de contenu. Réexaminer ses traductions et recalculer les résultats dérivés à partir des entrées actuelles. Ne recopier ni ancienne validation, ni confirmation de traduction, ni vérification, ni verrou. Ne pas contourner les règles de sécurité. Tout élément bloquant impose une nouvelle sélection explicite.

12. **Compensation traçable.** Exiger un motif et inscrire origin = restore avec un tableau sources contenant les numéros antérieurs de la même fiche. Pour des sources multiples, préciser la source de chaque événement dans le service. Conserver les liens aux preuves et à l’opération compensée si nécessaire. Écrire le résultat comme prochaine révision, sans déplacer le pointeur vers une ancienne révision. Une compensation peut elle-même être compensée. Restaurer une sauvegarde physique du catalogue relève de la [médiathèque](mediatheque.md) et d’une procédure différente.

## Exemple de restauration en révision 7

La révision 2 porte le modèle X. En 3 et 4 le modèle passe à Y puis revient à X. La révision 5 le remplace par Z. En 6, le fabricant annonce le produit. Une reprise du seul modèle de la révision 2 conserve le statut commercial de la révision 6. Les interventions 3 et 4 restent visibles malgré leur effet net nul.

```json
{
  "version": 1,
  "sources": [2],
  "events": [
    {"op": "set", "field": "model", "before": "Z", "after": "X", "sourceRevision": 2, "cause": "user"}
  ]
}
```

## Réalisation en 0.2.0

Le [journal local](../desktop/journal.ts) lit les états complets déjà inscrits par le schéma 3. Les nouvelles révisions ajoutent les écarts par groupe de champs et leur origine. L’écriture vérifie la révision de départ, réserve les codes et actualise l’index dans la même transaction. Une opération sans différence effective est annulée. La tentative de réutiliser un identifiant d’opération avec un contenu différent est refusée.

La [comparaison](../ui/HistoryPanel.tsx) montre les révisions intermédiaires, même après un retour à la valeur de départ. Le rapprochement conserve les groupes cochés du brouillon. Une restauration utilise une révision source par opération. Les groupes cohérents, notamment marque et SKU, ainsi que les listes, sont repris ensemble. Les usages historiques différents sont copiés localement. Les traductions reprises doivent être confirmées à nouveau. La validation et l’archivage se pilotent séparément. Les données absentes des anciens instantanés ne sont pas reconstituées.

Le périmètre couvre les données persistantes. Les simulations des futurs modules ne sont pas restaurables par ce journal. L’acteur est local. Les habilitations multi-utilisateurs, preuves et verrous des futurs modules restent hors de cette version.

## Vérifications

Les [tests métier](../tests/history.cjs) couvrent les exigences de validation, les dérogations, les écritures concurrentes, les lots, les sauvegardes sans effet et la restauration réversible. Les [tests du schéma](../tests/schema-v3.cjs) vérifient les contraintes SQLite. Le [parcours Electron](../tests/window.cjs) restaure le poids après redémarrage puis rapproche un brouillon avec une modification commune effectuée dans la fenêtre du catalogue.
