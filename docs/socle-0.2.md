# Revue du socle relationnel · Gear42 0.2.0

Les [six arbitrages](modele-0.2.md) sont acquis. Les douze principes ci-dessous sont validés. Voir la [revue suivante](referentiels-0.2.md). Le [SQL de référence](sql/catalog-v3.sql) sert à tester ces choix sur une base vide. Aucun catalogue réel ne doit être ouvert avec ce script.

## Catalogue

1. **Identité du catalogue.** Conserver une base par dossier UUID. La ligne singleton = 1 porte les paramètres. L’initialisation crée cette ligne et l’ouverture vérifie sa présence. Renommer le catalogue conserve son identité. Une copie appelée à coexister reçoit un nouvel UUID de dossier. Les identifiants internes restent relatifs au catalogue.

2. **Langues et paramètres.** Conserver locale pour l’interface FR/EN et theme pour dark, light ou system. Utiliser reference_locale pour les textes d’origine. Un utilisateur peut travailler en anglais sur un catalogue français sans inverser les traductions. Proposer le français aussi pour les créations, avec choix initial avant la première fiche. Après création de contenus, tout changement de langue de référence demande une opération dédiée.

3. **Séquence et masque.** next_ref désigne le prochain entier à attribuer. Réserver et insérer sous la même transaction. Une annulation ou collision ne consomme aucun numéro. Formater 1 en 000001 et 1000000 en 1000000. Proposer les variables {ref}, {brand}, {family} et {model}. En l’absence d’un composant requis, indiquer le manque et permettre une saisie manuelle. Refuser les variables inconnues. En cas de collision avec un code ou alias, conserver le brouillon et demander une correction, sans ajouter de suffixe arbitraire.

## Familles

4. **Hiérarchie.** family.id est stable. parent_id NULL représente une racine. Empêcher les cycles à l’insertion et au déplacement. position est un entier positif ou nul parmi les enfants d’un même parent. Proposer un tri par position, libellé traduit puis UUID pour les égalités. Une famille portant des articles peut également avoir des enfants.

5. **Libellés et codes courts.** family_label associe un libellé non vide par famille et par langue. Le service exige la langue de référence et utilise son libellé en repli. Proposer de refuser deux libellés de référence identiques sous un même parent, racines comprises, tout en les autorisant dans deux branches distinctes. Le code court reste facultatif et unique parmi les familles du catalogue. Une modification de libellé ou de code court conserve les codes article.

6. **Affectations.** L’article enregistré possède une famille principale, y compris au stade brouillon. Une famille secondaire ne peut être ni dupliquée ni égale à la principale. Pour promouvoir une secondaire, retirer la liaison, modifier la principale puis reclasser éventuellement l’ancienne, le tout en une transaction. Ne pas conserver automatiquement l’ancienne comme secondaire. Prévisualiser les effets d’un déplacement sur les descendants et l’héritage. Refuser la suppression d’une famille encore utilisée.

## Marques

7. **Référentiel.** brand.id est stable, name obligatoire et non traduit, short_code facultatif et unique parmi les marques. Les espaces de codes courts des marques et des familles sont indépendants. Proposer un avertissement pour les noms similaires, avec distinction volontaire des homonymes. Une suppression est bloquée si la marque est citée, y compris uniquement par un ancien SKU. Un renommage significatif affiché sur plusieurs fiches déclenche une analyse d’impact et une réindexation.

8. **Marque et SKU.** L’absence de marque est représentée par NULL. Un motif séparé peut justifier l’absence du SKU principal. À la validation, contrôler chaque exigence indépendamment. Ne pas créer de marque artificielle dédiée aux articles génériques. Un motif lié aux mots-clés exige la liaison correspondante. Lors d’un changement de marque, revoir les SKU actifs et conserver les anciens sous leur marque d’origine. Ne jamais modifier automatiquement le registre des codes article.

## Identité des articles

9. **Désignation et titre.** article.name contient la désignation obligatoire dans la langue de référence, name_revision sa révision propre. name_translation porte les traductions facultatives avec la révision source et leur confirmation. model est facultatif. Calculer le titre à la lecture par marque et modèle, modèle seul si la marque est absente, désignation localisée seule sans modèle. Ne stocker ni titre calculé ni traduction de repli.

10. **Identifiants et recherche.** Garder UUID et internal_ref immuables. article.code_key pointe vers le code courant possédé par l’article dans article_code. code_history relie chaque attribution à une révision. Proposer de normaliser les clés en NFC après retrait des espaces périphériques, en conservant casse, accents, ponctuation et zéros. Ainsi ABC et abc peuvent coexister. La recherche souple restitue les deux fiches, affiche le code courant et classe la correspondance exacte en premier. La duplication réserve ses propres identifiants et ne copie pas les alias.

11. **Nature et cycle de vie.** Les cinq natures sont matériel, accessoire, conditionnement, ensemble et immatériel. Elles sont indépendantes de la famille. Pour une ancienne fiche sans nature enregistrée, proposer matériel à confirmer avant validation, sans déduction depuis le nom. Le statut fabricant démarre à unknown. archived_at et last_validated_at sont indépendants. La validation volontaire exige les contrôles métier. Une modification significative d’une fiche validée impose pending_review, sans effacer la dernière date de validation.

12. **Révision et concurrence.** Démarrer à la révision 1. À chaque écriture effective, comparer la révision observée, produire la suivante et écrire le journal atomiquement. La clé différée (id, revision, review_status) exige une entrée correspondante dans article_revision au COMMIT. Le service calcule la significativité, garantit la progression et contrôle les prérequis. Une fiche modifiée ailleurs conserve son brouillon en cas de conflit. Aucune revalidation par simple réouverture.

## Contrôles avant la future migration

| Vérification | SQLite de référence | Service ou migration à développer |
| --- | --- | --- |
| Catalogue | Unicité et protection de la ligne, valeurs par défaut, compteur non décroissant | Initialisation complète, validation du masque, attribution sans trou sur échec |
| Classement | Clés étrangères, cycles, codes courts uniques, exclusion des rôles simultanés | Libellé de référence, homonymes, ordre, impact métier |
| Marque | UUID immuable, nom non vide, incompatibilité marque et dispense, restrictions de suppression | Motifs, adéquation SKU et marque, exceptions et revalidation |
| Article | Identifiants, valeurs autorisées, réservation et cohérence du statut avec le journal | Génération, contrôle Unicode, traduction, titre, validation volontaire et progression de la révision |

La reprise proposée reste ordonnée par code binaire puis UUID. Sur deux fiches DEMO-001 et DEMO-002, les références internes deviendraient 000001 et 000002, les codes existants resteraient identiques et le compteur passerait à 3. Contrôler les collisions avec les alias avant toute écriture. Si le prochain code généré est déjà réservé, demander un code manuel ou un autre masque. Les exemples de session ne constituent pas une source de référence.

La reprise de toutes les fiches en brouillon est validée. Le principe 11 retient le matériel à confirmer avant validation. L’ordre binaire de reprise reste proposé. Les tests de [schema-v3.cjs](../tests/schema-v3.cjs) couvrent des contraintes du DDL et des transactions d’exemple, sans exercer de migration.
