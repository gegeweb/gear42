# Gear42 0.1.0 · Proposition technique

## Frontières et cycle de vie

Vite compile React pour une page locale. Le processus principal Electron possède les fenêtres, les menus et le répertoire utilisateur. Une passerelle preload isolée expose des opérations nommées, sans accès générique à IPC, Node ou SQL. Le processus principal vérifie la fenêtre émettrice et les arguments. Le rendu reçoit des instantanés sérialisables. Il conserve la sélection par UUID et une copie de travail temporaire pour chaque fenêtre article.

Un service TypeScript orchestre la sélection du catalogue, les préférences et la modification des données de démonstration. Un contrat de dépôt exprime les opérations métier. Seul l’adaptateur connaît les requêtes paramétrées, transactions et migrations. SQLite embarqué via node:sqlite évite une compilation native séparée. Les accès synchrones conviennent aux petits jeux de démonstration. Déporter les imports et calculs longs dans un processus de travail avant les traitements en masse. SQL Server et MariaDB auraient chacun leur propre schéma physique et les mêmes tests de contrat. Une source de synchronisation alimentera la simulation d’import sans remplacer le dépôt actif.

## Schéma physique initial

Sous userData/catalogs, chaque dossier UUID contient catalog.sqlite et media/. Aucun nom saisi ne sert de chemin. Les noms d’affichage peuvent se répéter. Un seul catalogue ouvert par fenêtre. À la réouverture, choisir le catalogue dans la liste. Une nouvelle base reçoit les exemples une seule fois.

| Table | Colonnes et contraintes |
|---|---|
| catalog | singleton entier PK égal à 1, name texte obligatoire, locale fr/en, theme dark/light/system |
| family | id UUID texte PK, parent_id FK nullable vers family, fr et en obligatoires |
| article | id UUID texte PK, code texte unique non vide, name texte non vide, family_id FK obligatoire vers family |

Activer les clés étrangères à chaque ouverture. Utiliser PRAGMA user_version, 0 pour une base vierge, 1 pour ce schéma. Appliquer le DDL, les exemples et le changement de version dans une transaction avec annulation sur erreur. Refuser les versions futures. Avant toute migration destructive, sauvegarder la base fermée et vérifier la restauration. Le prototype ne permet de changer que le nom de la référence. L’arbre et les codes restent fixes.

## Évolution relationnelle proposée, hors migration 1

Les entités portent des UUID. Les tables de liaison ont une clé composée des références indiquées sauf répétitions ordonnées. Les suppressions de références utilisées sont bloquées. Vérifier les cycles par parcours des ancêtres dans la transaction d’écriture.

- **Identité** — Ajouter article.internal_ref unique et immuable, brand_id facultatif vers brand, model facultatif, états interne et commercial, archived_at et notes privées. Conserver article.name pour la désignation de référence. Ajouter catalog.reference_locale, indépendant de catalog.locale qui pilote l’interface, et article_translation(article_id, locale, name) avec clé primaire (article_id, locale) pour les traductions facultatives. Résoudre la désignation avant de composer le titre, sans recopier la valeur de repli en base. Pour les catalogues existants, faire confirmer la langue des désignations avant de la fixer. Calculer le titre dans une fonction partagée entre liste, inspecteur et fiche, sans le stocker séparément. code_history(article_id, changed_at, old_code, new_code), article_family(article_id, family_id) pour les classements secondaires et collection_article(collection_id, article_id). Garder family_id comme unique source d’héritage.
- **Dictionnaire** — property(id, kind, group_id, unit_id), property_label(property_id, locale, label), unit(id, dimension, scale, offset), choice_list et choice. family_rule(family_id, property_id) et article_rule(article_id, property_id) portent exigence, exclusion, ordre et KPI. À partir de article.family_id, remonter les liens family.parent_id. Appliquer les champs non nuls de family_rule de la racine à la famille principale, puis ceux de article_rule. Une règle d’article peut introduire une propriété absente de la branche. Réserver article_family au classement et à la navigation, sans consulter cette table pour résoudre les règles héritées. Une exclusion masque sans effacer. value(id, article_id, property_id, parent_value_id, position, unit_id) référence son composé et possède une charge typée exclusive (texte, nombre, booléen, choix ou bornes). Absence de ligne pour une valeur inconnue. Séparer validation, complétude, provenance et verrouillage.
- **Liens** — relation(id, source_id, target_id, kind, capacity, alternative_group_id) relie deux articles distincts. Unicité du triplet orienté, ordre canonique des UUID pour les deux types symétriques, index unique partiel sur source_id pour VARIANT_OF. Refuser les cycles de composition et de variantes. Capacité entière strictement positive si renseignée. configuration(id, package_id, measured_kg, calculated_kg) et content(configuration_id, relation_id, quantity) décrivent les chargements mixtes. Vérifier la concordance du colis et les quantités positives. Dimensions en mm, masses en kg, priorité au mesuré. L’ordre des cotes du FLY reste ouvert.
- **Ressources** — asset(id, mode, location, rights, credit, locale), asset_version(id, asset_id, digest, location) et article_asset(article_id, asset_id, role). Indexer les empreintes, préserver les originaux. import_batch et change_event relient sources, valeurs avant/après et révisions. Comparer la révision avant restauration. Les publications publiques projettent une liste explicite de champs publics, indépendante du thème.

## Recette

Créer deux catalogues sur disque, renommer un exemple, changer langue et thème, rouvrir les deux et comparer. Vérifier le refus des données invalides et des schémas futurs. En interface, contrôler les volets, le double-clic, l’abandon d’une saisie et À propos dans les deux langues. Les rubriques sans contenu restent absentes en lecture. Les onglets métier complets relèvent des jalons suivants.

## Schéma 2 · Première fiche à onglets de la 0.2

À l’ouverture, une transaction ajoute à article les colonnes description (texte vide par défaut), impedance (Ω) et net_kg (kg). Les mesures sont réelles, positives ou nulles au sens numérique. SQL NULL indique une mesure inconnue, distincte de zéro. Les anciens articles conservent leurs identifiants, codes et noms. Aucune mesure n’est déduite des noms. Seules les nouvelles démonstrations initialisent la X8 à 8 Ω et 12 kg. La 0.1.0 refuse le schéma 2. Aucun retour automatique au schéma 1 n’est prévu.

Le composant ArticleDialog conserve une copie de travail commune aux six onglets. La vue d’ensemble regroupe identification et présentation. Technique et Logistique conservent leur contexte lors du changement de mode si la rubrique reste renseignée. Les associations et documents sont réservés aux jalons 0.4 et 0.5. Le service valide les quatre champs avant une écriture SQL unique. L’impédance est un champ provisoire pour éprouver le parcours avant la mise en place du dictionnaire typé.


## Attribution des identifiants · Proposition pour la 0.2

Conserver le compteur de références et le masque du code article dans les paramètres du catalogue. Le service métier interprète le masque. À la création, l’adaptateur réserve le prochain numéro et insère l’article dans une même transaction. Une contrainte d’unicité protège chaque identifiant. Ne pas déduire le prochain numéro du nombre d’articles. L’archivage ne libère aucun numéro.

En modification, exclure la référence interne des champs modifiables. Lire le code enregistré, appliquer les changements et ajouter une ligne à code_history si le code a changé, dans une seule transaction. Les liens entre entités continuent d’utiliser l’UUID. Pour la migration, conserver les codes existants et définir un ordre déterministe d’attribution des références internes.

### Réservation des codes courants et historiques

Ajouter brand.short_code et family.short_code. Le générateur lit ces valeurs à la création ou sur demande explicite. Une modification des référentiels ne déclenche aucune réécriture des codes article.

Proposition de stockage par catalogue — un registre article_code(code_key PK, article_id FK, code) associe chaque clé de comparaison à un seul UUID propriétaire. Y inscrire les codes actuels à la migration. Toute création ou modification réserve la clé dans ce registre avant de valider le code courant. Une clé appartenant à un autre article provoque l’annulation de la transaction. Appliquer la même règle de comparaison à la recherche et à l’écriture.

Conserver les anciennes entrées du registre pour la recherche, y compris après archivage. La recherche rejoint l’article par UUID et affiche le code courant. Garder code_history pour la chronologie. La réservation, la mise à jour et l’historisation forment une seule transaction. Un aperçu ou une annulation ne réserve aucun code.

### Références fabricant · Proposition de stockage

Conserver les références dans manufacturer_ref(id, article_id, brand_id, value, role, valid_from, valid_until). Le rôle distingue principal et alternatif. Une date de fin absente indique une référence active. Un index unique partiel sur article_id pour les lignes principales actives garantit au plus un SKU principal. Conserver les valeurs en texte et indexer la recherche sur toutes les périodes.

Lors d’un remplacement, clôturer l’ancienne ligne et insérer la nouvelle dans la même transaction. Préserver la marque historique et vérifier la cohérence des références actives avec la marque de l’article. Dédupliquer les résultats de recherche par UUID article. Les contrôles d’unicité par marque et leurs exceptions sont distincts du registre des codes article.

Rattacher les références fournisseurs à une source de type supplier. Une valeur fournisseur identique à un SKU ne crée aucun lien implicite entre eux.

### Référentiel de mots-clés · Proposition de stockage

Dans chaque catalogue, keyword(id, visibility) porte la visibilité public ou internal. keyword_label(keyword_id, locale, label) contient un libellé par langue et article_keyword(article_id, keyword_id) relie les articles aux mots-clés. Les deux tables de liaison utilisent leurs deux premiers champs comme clé primaire. Un changement de langue conserve les associations et la visibilité.

Créer les deux mots-clés initiaux avec leurs libellés lors de l’initialisation du catalogue, sans liaison aux articles. Pour les publications publiques, sélectionner uniquement les mots-clés de visibilité public avant de résoudre les traductions. Un changement de visibilité dans le référentiel s’applique ainsi à tous les articles associés lors des publications suivantes.

### Cycle de vie · Proposition de stockage et de contrôle

Séparer article.review_status (draft, pending_review, validated), article.manufacturer_status (unknown, announced, in_production, end_of_life, discontinued) et article.archived_at (date facultative). Traduire les libellés dans l’interface. Conserver les événements de validation et de changement de statut avec date, révision, origine et motif.

Le service métier compare les valeurs persistées et finales, quel que soit le canal d’écriture. Si la fiche était validée et qu’au moins une différence est significative, enregistrer les changements, le passage à pending_review et l’événement correspondant dans la même transaction. Une écriture refusée ou annulée ne crée aucun événement. Conserver la dernière date de validation indépendamment de l’état courant.

### Contrôle de publication · Proposition technique

Le service de publication reçoit explicitement la destination du document. Pour une publication publique, vérifier pour chaque fiche que review_status vaut validated et que archived_at est nul, puis sélectionner les champs publics. Appliquer ce contrôle à la révision utilisée pour générer le document, y compris dans une collection ou un lot. Une prévisualisation antérieure ne dispense pas de ce contrôle. Pour un document interne, ne pas filtrer les fiches sur leur statut ou leur archivage. La génération ne modifie aucun statut.

### Sources externes · Proposition de stockage

- external_source(id, kind, name) centralise les sources dans la base du catalogue. Une modification du nom conserve l’UUID et les liens existants.
- external_ref(id, article_id, source_id, value, url, internal_note, status) relie une référence à un article et à une source par clés étrangères obligatoires. Stocker value en texte non vide, url et internal_note en texte facultatif. Limiter status à active ou obsolete.
- Proposer une contrainte unique sur (article_id, source_id, value). Elle autorise plusieurs valeurs par couple article et source. Changer le statut de la ligne existante évite de dupliquer une référence obsolète. Empêcher la suppression d’une source encore référencée.

### Codes-barres et QR codes · Proposition de stockage

Séparer article_symbol(id, article_id, format, payload, origin, source_label, payload_source) du registre des codes article et des références externes. Une fiche accepte plusieurs lignes. Conserver payload en texte, y compris ses zéros initiaux. Distinguer l’origine (existing ou generated) du format de représentation. Pour un code existant, préserver la valeur fournie et renseigner éventuellement sa provenance dans source_label.

Pour une génération par défaut, le service lit article.internal_ref dans le catalogue actif après attribution définitive, puis enregistre cette valeur avec payload_source égal à internal_ref. L’adaptateur graphique reçoit le format et la valeur exacte à représenter. Une modification de article.code ne réécrit aucune de ces valeurs. Comme la séquence est propre au catalogue, une recherche par cette référence se fait dans le contexte du catalogue actif.

### Applications et usages · Proposition de stockage

Définir usage_entry(id, owner_article_id) avec propriétaire absent pour un usage partagé, et usage_label(usage_id, locale, label) avec une ligne par langue. La liaison article_usage(article_id, usage_id, position) porte l’ordre propre à chaque article. Garantir l’unicité de la position et de l’usage par article. Interdire la liaison d’un usage personnalisé à une autre fiche que celle de son propriétaire.

Comparer les séquences ordonnées d’identifiants et les libellés avant et après enregistrement. Pour une modification partagée, retrouver les articles par usage_id et appliquer la règle de revalidation aux fiches concernées dans la même transaction. Une simple renumérotation des positions qui préserve l’ordre ne modifie pas la liste.

### Format rédactionnel version 1 · Préparation en 0.2

Le [contrat TypeScript](../desktop/presentation.ts) définit une représentation JSON indépendante de l’éditeur et du moteur SQL. Le numéro de version du document évolue indépendamment du schéma SQLite. Stockage proposé par article et par langue — texte simple pour la description courte, document de type description pour la description détaillée. Le commentaire interne est un document distinct de type internalNote, hors du contenu public. Les usages restent dans leurs tables relationnelles.

Exemple de description contenant une référence de propriété fictive.

```json
{
  "version": 1,
  "kind": "description",
  "blocks": [
    {
      "type": "paragraph",
      "content": [
        { "type": "text", "text": "Impédance nominale de " },
        { "type": "property", "propertyId": "8bd751d4-dbe1-4c54-85a4-b4b2ef194bf3", "marks": ["bold"] },
        {
          "type": "ifPresent",
          "propertyId": "11206818-b530-41a1-9af7-215cb52649d6",
          "content": [
            { "type": "text", "text": " et poids net de " },
            { "type": "property", "propertyId": "11206818-b530-41a1-9af7-215cb52649d6" }
          ]
        },
        { "type": "text", "text": "." }
      ]
    }
  ]
}
```

Le champ référence la définition de propriété par UUID stable. Sa valeur, son unité et son libellé traduit restent dans le dictionnaire et les données de l’article. En 0.3, résoudre chaque référence pour l’article et la langue de sortie. Une modification de valeur suit la règle de revalidation technique sans réécrire les textes. Une valeur absente reste distincte de zéro ou faux.

Le [convertisseur de l’éditeur](../ui/document.ts) transforme la mise en forme en blocs et conserve les UUID des propriétés. Le [contrat v1](../desktop/presentation.ts) valide les documents avant écriture et lecture. L’[adaptateur SQLite](../desktop/presentation-store.ts) écrit les contenus dans la transaction de la fiche. La projection texte reste disponible pour la compatibilité. La migration reprend chaque ligne de l’ancienne description comme texte littéral. Un document inconnu reste intact et bloque l’écriture de Présentation.

### Contrôle des champs dynamiques · Cible 0.3

Après sélection du modèle et de la langue effective, parcourir uniquement le contenu retenu. Pour ifPresent, consulter la présence de la propriété par UUID. Un test de présence doit accepter 0 et false. Si la propriété est absente, ignorer le fragment sans parcourir ses enfants. Sinon, traiter son contenu normalement. Chaque nœud property atteint exige une valeur, même si sa propriété diffère de celle de la condition.

Signaler les champs manquants avec l’article, la langue, la rubrique et le libellé de propriété. Bloquer uniquement la sortie publique concernée. Réutiliser ce contrôle lors du rendu PDF, sur la même révision que les données publiées. Le format version 1 anticipe ce comportement sans exécuter de code fourni par l’utilisateur.

### Révisions de traduction · Proposition technique

Associer une révision source à chaque contenu traduisible, par exemple la description courte d’un article ou le libellé d’un usage partagé. Incrémenter cette révision uniquement si le contenu source enregistré change. Comparer les documents structurés avant résolution des champs dynamiques. Une nouvelle valeur technique ou un déplacement dans la liste des usages ne modifie pas à lui seul le texte à traduire.

Pour chaque langue cible, conserver le document traduit, la révision source utilisée pour la dernière saisie ou confirmation et un indicateur de confirmation. Calculer l’état dans cet ordre.

1. Sans contenu traduit, retourner « Absente » avant tout repli linguistique.
2. Si la révision utilisée diffère de la révision courante, retourner « À actualiser », en conservant le document et son état de travail.
3. À révision identique, retourner « À jour » si la traduction est confirmée, sinon « En cours ».

Enregistrer une reprise contre la révision effectivement consultée. Vérifier cette révision lors de la confirmation pour éviter de déclarer à jour une traduction d’une version dépassée. Ne jamais réécrire les traductions lors de la sauvegarde du texte source.

### Contrôle linguistique des publications · Cible 0.7

Proposition technique — transmettre au service de publication la langue de sortie et le mode standard ou strict, distinct de la destination publique ou interne. Déterminer le contenu retenu pour chaque emplacement du modèle. En standard, réunir les replis dans un rapport à confirmer. En strict, signaler les traductions requises non à jour comme erreurs bloquantes. Contrôler les propriétés dynamiques sur le texte effectivement retenu. Ne pas modifier les documents sources ni les états de traduction. Recalculer le contrôle si le modèle, la langue, le mode ou les données changent avant génération.

## Médiathèque et sauvegardes

Proposition associée aux [règles communes de la médiathèque](mediatheque.md), sans migration à ce stade. Conserver le dossier existant du catalogue et proposer cette organisation relative.

```text
catalog.sqlite
media/
  originals/
  staging/
  cache/
```

Le service métier orchestre les imports et les contrôles d’usage via les adaptateurs de données et de stockage. Le rendu ne manipule ni les fichiers ni la base. Compléter le modèle proposé par une table de contenus physiques distincte des versions documentaires, des références explicites aux versions citées, un inventaire des membres de lots et un journal de reprise. Les chemins gérés sont relatifs au catalogue. Les références externes restent séparées.

Préparer la copie dans staging, vérifier son intégrité, réserver le contenu, finaliser le fichier puis valider les liens en transaction. En cas d’interruption entre stockage et base, rapprocher le journal et l’inventaire avant nettoyage. Conserver la corbeille comme état logique pour préserver les contenus partagés. Produire les sauvegardes hors de cette arborescence avec un adaptateur d’instantané propre au moteur et une suspension coordonnée des écritures de fichiers.


## Fenêtres article du prototype 0.2

Le processus principal associe chaque fenêtre Electron non modale au couple catalogue et article. Il valide la provenance IPC, conserve une connexion SQLite dédiée à cette fiche et limite ses écritures persistantes à son propre article. Le catalogue principal conserve son sélecteur. Les fenêtres sont isolées du système de fichiers et utilisent le même preload en contexte isolé.

Les exemples en mémoire sont partagés par catalogue pendant la session. Une révision de session protège les enregistrements simultanés. Les autres fenêtres du même catalogue reçoivent un instantané actualisé. Le brouillon de chaque fiche reste local. Une modification concurrente des associations affectant le brouillon peut imposer de reprendre l’édition. Ce mécanisme de démonstration ne remplace pas les futures transactions métier et habilitations. Aucun changement de schéma.

## Cible 0.2.0 · Schéma 3

Le [modèle relationnel détaillé](modele-0.2.md) consolide les propositions précédentes, notamment la réservation des codes, les révisions et le stockage des traductions. Le [DDL de référence](sql/catalog-v3.sql) initialise les bases vides. L’adaptateur utilise [la migration contrôlée](migration-0.2.md) pour les catalogues existants.

Le [journal et les transactions](historisation-0.2.md) utilisent la révision durable de chaque fiche. Les usages partagés contrôlent les révisions des fiches liées. Le processus principal vérifie les [conditions de validation](../desktop/validation.ts) avant enregistrement. La session ne rapproche que les exemples en mémoire. Les notifications suivent la validation de la transaction.
