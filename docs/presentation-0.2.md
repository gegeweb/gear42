# Présentation · Revue du schéma 3

Les [règles fonctionnelles](presentation.md) et les [douze principes des référentiels](referentiels-0.2.md) sont acquis. Les douze choix de stockage suivants sont validés pour la 0.2.0. Le prototype utilise le [schéma 3](sql/catalog-v3.sql) sans nouvelle migration.

## Contenus et format rédactionnel

1. **Une source par contenu.** La désignation reste dans article.name. La clé de description est (article_id, kind), avec short ou detailed. Chaque ligne porte body dans la langue de référence du catalogue et revision. Un article peut avoir zéro, une ou deux descriptions. Une source jamais renseignée n’a pas de ligne. Pour vider une source traduite, demander un arbitrage explicite avant retrait et conserver les textes dans l’historique. Ne jamais supprimer les traductions en cascade.

2. **Description courte.** Stocker le texte brut Unicode sans présentation ni interpolation. Conserver le seuil indicatif de 250 caractères dans l’éditeur sans troncature SQL. Une description courte absente ne se déduit pas de la désignation.

3. **Description détaillée.** Enregistrer le document JSON v1 du [contrat TypeScript](../desktop/presentation.ts). Paragraphes, titres de niveaux 2 et 3, listes ordonnées ou simples, texte avec gras, italique, soulignement et liens. Le service valide chaque nœud, les liens, les limites de profondeur et les identifiants. SQLite contrôle l’enveloppe JSON, la version entière 1, le type description et la présence d’un tableau blocks. Produire une sérialisation stable avant comparaison, sans normaliser les espaces rédactionnels. Refuser les écritures incompatibles. À la lecture d’un format inconnu, préserver l’original sans le réécrire.

4. **Note interne.** internal_note possède au plus une ligne par article, avec document de type internalNote. Garder la langue de saisie sans traduction automatique. Autoriser paragraphes, listes, liens, gras et italique. Exclure les propriétés dynamiques et les titres dans le validateur métier. Le journal de la fiche enregistre les corrections. Une note seule conserve la validation. Le service de publication publique ne sélectionne jamais cette table.

## Traductions

5. **Révision source indépendante.** Un changement effectif du texte de référence incrémente sa seule révision. Comparer les documents structurés avant rendu. Un changement de mesure ou d’ordre d’usage ne modifie pas les textes. Les déclencheurs vérifient la progression de la révision sur UPDATE. Après suppression et recréation, attribuer une révision supérieure à la dernière connue via le journal pour éviter de rattacher une ancienne traduction à une nouvelle source.

6. **Éditions linguistiques.** description_translation est identifiée par (article_id, kind, locale), usage_translation par (usage_id, locale). Chaque cible contient son propre texte ou document, source_revision et confirmed. Normaliser les langues dans le service. Ne jamais dupliquer la langue source. Les vues description_translation_state et usage_translation_state calculent les états des lignes présentes. L’absence de ligne pour la langue demandée se détecte par jointure externe, avant tout repli.

| Situation | État affiché |
| --- | --- |
| Aucune ligne cible | Absente |
| Révision source différente, quel que soit confirmed | À actualiser |
| Révision identique et confirmed = 0 | En cours |
| Révision identique et confirmed = 1 | À jour |

7. **Confirmation concurrente.** Conserver la révision réellement consultée. Après changement de source, garder les traductions et leur indicateur de confirmation antérieur. Refuser toute nouvelle écriture de traduction basée sur une révision dépassée. Afficher la source actuelle et conserver le brouillon pour rapprochement. Autoriser une confirmation explicite sans retouche après comparaison. Ne jamais substituer silencieusement le numéro de la dernière révision. Une traduction confirmée modifiée repasse en cours sauf confirmation explicite. Pour éviter deux modifications concurrentes de la même traduction partagée, comparer aussi son état initial dans la transaction.

## Applications et usages

8. **Propriété de l’entrée.** usage_entry conserve id, owner_article_id, label et revision. Un propriétaire NULL désigne un usage commun. Un UUID d’article réserve l’entrée à cette fiche. Pour personnaliser un usage commun, créer une entrée locale et remplacer le rattachement au même rang. Conserver la provenance dans le journal. Reprendre uniquement les traductions choisies et les faire confirmer si le sens a changé. Aucun lien implicite entre deux libellés identiques.

9. **Ordre par article.** article_usage contient article_id, usage_id et position à partir de zéro. Une même entrée et une même position ne peuvent apparaître deux fois dans une liste. Réordonner la liste dans une transaction, par suppression puis réinsertion des seules liaisons concernées. Comparer la séquence des UUID pour distinguer changement d’ordre et renumérotation technique. Détacher une entrée partagée conserve son texte et ses traductions.

10. **Effets partagés.** Avant de modifier une entrée commune ou sa traduction, énumérer les fiches liées, y compris archivées. Présenter l’impact et proposer une copie locale. Après confirmation, vérifier les révisions, modifier et journaliser le lot dans la même transaction. Toute modification effective d’usage est significative. Les fiches validées concernées repassent à « À vérifier », les brouillons restent brouillons et l’archivage est conservé. Si une fiche est en conflit, reprendre le lot sans appliquer de mise à jour partielle.

## Champs dynamiques

11. **Référence stable dès la 0.2.** Conserver les nœuds property et ifPresent dans chaque version linguistique de la description détaillée. propertyId désigne la définition technique par UUID. Ne figer ni valeur, ni unité, ni libellé traduit. Le dictionnaire de la 0.3 portera la résolution. Un éventuel index inverse pourra être reconstruit en parcourant les documents, y compris les conditions et leurs enfants. Le JSON reste la source de vérité. Les textes du schéma 2 seront repris littéralement, sans interpréter les accolades ni le HTML.

12. **Résolution en 0.3 et contrôle de publication en 0.7.** Choisir d’abord le contenu et la langue effective. En mode standard, repli après rapport et confirmation. En mode strict, bloquer le document si une traduction utilisée manque ou n’est pas à jour. Tester la présence indépendamment de la valeur. Si la condition échoue, omettre tout le fragment sans parcourir ses enfants. Tout champ effectivement atteint est obligatoire par défaut. Une valeur manquante bloque la sortie publique concernée, avec simple signalement en aperçu et en interne. Une référence non résolue doit être signalée. Aucune évaluation de code libre.

## Exemple de document fictif

Le premier UUID désigne l’impédance et le second le poids net. Le texte conditionnel contient son propre espace initial. Le point final est inconditionnel.

```json
{
  "version": 1,
  "kind": "description",
  "blocks": [{
    "type": "paragraph",
    "content": [
      {"type": "text", "text": "Impédance de "},
      {"type": "property", "propertyId": "270947b8-8798-45d2-8d55-12507d8fe2fa"},
      {"type": "ifPresent", "propertyId": "9a524d1a-c419-4a60-b9c3-565b5957fec3", "content": [
        {"type": "text", "text": " et poids net de "},
        {"type": "property", "propertyId": "9a524d1a-c419-4a60-b9c3-565b5957fec3"}
      ]},
      {"type": "text", "text": "."}
    ]
  }]
}
```

| Données | Résultat attendu |
| --- | --- |
| 8 Ω et 12 kg | Impédance de 8 Ω et poids net de 12 kg. |
| 8 Ω et poids absent | Impédance de 8 Ω. |
| 8 Ω et 0 kg | Impédance de 8 Ω et poids net de 0 kg. |
| Impédance absente | Publication publique de ce contenu bloquée |

## Vérifications

Les [tests du schéma](../tests/schema-v3.cjs) couvrent les contraintes SQLite. Les [tests de persistance](../tests/presentation.cjs) contrôlent la relecture sur disque, les révisions linguistiques, la protection des notes et les modifications partagées. Le [parcours Electron](../tests/window.cjs) vérifie après redémarrage la conservation du commentaire formaté et de la traduction anglaise devenue obsolète, champs dynamiques compris.
