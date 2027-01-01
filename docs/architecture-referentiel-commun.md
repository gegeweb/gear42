# Référentiel commun · architecture cible V1

**Décision du mainteneur.** Gear42 conserve Electron, React et TypeScript sur macOS, Windows et Linux, l’identité graphique, les thèmes, FR/EN, le renderer isolé et la licence GPL-3.0-or-later. L’installation locale utilise SQLite par défaut. PostgreSQL est le premier moteur serveur exigé pour la V1. La cible est une application de bureau qui se connecte à un référentiel à la fois.

**Point de départ.** À `ca81bf9`, Gear42 0.10.0 utilise SQLite 16 par catalogue. La base commune, PostgreSQL, ODS et le transfert entre moteurs restent à réaliser et qualifier. Voir [l’audit du code](audit-persistance.md), [le premier chantier](chantier-persistance-sqlite.md), [la trajectoire](../ROADMAP.md) et [l’étude comparative historique](consolidation-modele-article.md). Les règles de portée et de cycle de vie ci-dessous remplacent les hypothèses antérieures. Les structures, noms, clés et protocoles techniques proposés restent à éprouver.

## Modèle conceptuel

Une seule base contient tous les catalogues du référentiel. Un article existe indépendamment de ses affectations. Le catalogue courant présente une vue du même article enrichie de données locales. L’archive autonome est un instantané transportable. Le référentiel reste dédié aux données techniques. Aucune appartenance n’exprime de possession ni de disponibilité.

```mermaid
erDiagram
    REFERENTIEL ||--|{ CATALOGUE : contient
    REFERENTIEL ||--o{ ARTICLE : identifie
    ARTICLE ||--o{ APPARTENANCE : participe
    CATALOGUE ||--o{ APPARTENANCE : affecte
    CATALOGUE ||--o{ FAMILLE : organise
    FAMILLE o|--o{ FAMILLE : contient
    APPARTENANCE ||--o{ CLASSEMENT : recoit
    FAMILLE ||--o{ CLASSEMENT : classe
    CATALOGUE ||--o{ REGLE : configure
    PROPRIETE ||--o{ REGLE : cible
    REFERENTIEL ||--o{ PROPRIETE : definit
    ARTICLE ||--o{ VALEUR_TECHNIQUE : possede
    PROPRIETE ||--o{ VALEUR_TECHNIQUE : type
    ARTICLE ||--o{ REVISION_COMMUNE : evolue
    REVISION_COMMUNE }o--o{ SOURCE : justifie
    APPARTENANCE ||--o{ REVISION_LOCALE : evolue
    APPARTENANCE ||--o| VALEUR_INDICATIVE : documente
    REFERENTIEL ||--o{ TYPE_ASSOCIATION : definit
    TYPE_ASSOCIATION ||--o{ ASSOCIATION : contraint
    APPARTENANCE ||--o{ ASSOCIATION : origine
    APPARTENANCE ||--o{ ASSOCIATION : destination
    ASSOCIATION ||--o| CONDITIONNEMENT : precise
    APPARTENANCE ||--o{ BESOIN : exprime
    BESOIN }o--o{ APPARTENANCE : propose
    APPARTENANCE ||--o{ LIGNE_COMPOSITION : compose
    LIGNE_COMPOSITION }o--|| APPARTENANCE : composant
    ARTICLE ||--o{ DECLARATION_ORIGINE : documente
    ARTICLE ||--o{ CLASSEMENT_DOUANIER : recoit
    TERRITOIRE o|--o{ CLASSEMENT_DOUANIER : delimite
    ARTICLE }o--o{ DOCUMENT : reference
    DOCUMENT ||--|{ VERSION_DOCUMENT : conserve
    VERSION_DOCUMENT }o--o| CONTENU : utilise
    APPARTENANCE }o--o{ VERSION_DOCUMENT : selectionne
    ARTICLE ||--o{ IDENTIFIANT_EXTERNE : correspond
    APPARTENANCE ||--o{ IDENTIFIANT_LOCAL_EXTERNE : correspond
```

Le diagramme montre les dépendances principales. Le conditionnement au bout d’une association est lui-même un article. Le détail `CONDITIONNEMENT` sur la relation décrit la capacité. Les deux types d’identifiants externes distinguent les correspondances globales des correspondances locales.

## Répartition des données

Les portées métier sont validées. Les modalités de représentation des éléments existants signalées comme propositions permettent de tester le découpage sans figer le SQL.

| Portée                          | Données                                                                                                                                                                     | Règles d’usage                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Référentiel                     | Identité du référentiel, articles, marques et pays de marque, fabricants, domaines officiels, dictionnaires communs et leurs versions                                       | Identifiants permanents indépendants des codes, noms et langues                                                                |
| Article                         | Nature, identification fabricant ou statut générique/interne, marque si pertinente, fabricant, modèle, référence fabricant principale et alternatives, statut commercial    | Historiser les anciennes références. Un SKU seul ne prouve pas l’identité                                                      |
| Article                         | Désignation et description technique de référence, traductions, révisions et preuves                                                                                        | Les contenus communs restent éditables depuis le référentiel même sans affectation                                             |
| Article                         | Dimensions principales L × H × P en mm, cotes en utilisation si différentes, poids net en kg, tare, cotes extérieures et intérieures utiles des conditionnements            | Une seule mesure intrinsèque par rôle. Préserver la présentation des caisses en cm, la précision et la provenance              |
| Dictionnaire commun             | Propriétés, groupes sémantiques, libellés FR/EN, types, rôles, options, unités de référence, conversions et versions                                                        | Une création depuis un catalogue enrichit le dictionnaire sans activer la propriété ailleurs                                   |
| Article et propriété            | Valeurs simples, plages, occurrences et cellules composées, texte et unité d’origine, normalisation, source, vérification, verrou et historique                             | Conserver zéro et faux, distinguer inconnu et sans objet. Les règles locales ne suppriment jamais une valeur                   |
| Article et territoire           | Fabrications déclarées, origines douanières, justificatifs, certifications, conformité, SH et classements territoriaux datés                                                | Documenter les variantes et la portée, indépendamment du choix de publication                                                  |
| Référentiel documentaire        | Images, PDF, plans, fiches, liens, versions, types, langues, auteurs, dates, sources, crédits, licences et restrictions                                                     | Rattachement multiple, image principale commune par article, droits opposables à toute sélection locale                        |
| Référentiel                     | Types d’associations et contraintes, faits techniques fabricant sourcés                                                                                                     | Une assertion fabricant ne crée aucune relation active                                                                         |
| Catalogue                       | Nom, identifiant, langue éditoriale, devise par défaut, familles, masque et séquence de codes, nomenclatures, applicabilité, validation, ordre, KPI et publication          | Chaque taxonomie est indépendante. Les préférences personnelles restent distinctes                                             |
| Appartenance                    | Code interne et alias, classement principal et secondaires, activation, visibilité, validation locale, désignation et description personnalisées facultatives               | Proposition de conserver référence séquentielle, symboles générés, notes internes et mots-clés éditoriaux à cette portée       |
| Appartenance                    | Une valeur de référence courante, devise, nature, date, source éventuelle, historique et visibilité                                                                         | Une modification n’affecte aucun autre catalogue                                                                               |
| Appartenance                    | Image de substitution, sélection des documents, ordre, visibilité par audience et réglages de publication                                                                   | Hériter du commun à défaut de personnalisation, respecter les droits                                                           |
| Catalogue et liens              | Associations et versions, préférences, sens de publication, capacités, besoins, compatibilités contextuelles, compositions, chargements, pesées et simulations enregistrées | Référencer les appartenances du catalogue, conserver les quantités théoriques dans leur contexte                               |
| Traçabilité                     | Preuves et décisions techniques communes, révisions locales de classement, de relation et de publication, auteur, date et motif                                             | Proposition de lier les deux journaux par opération et de conserver les identifiants externes avec leur système et leur portée |
| Installation ou utilisateur     | Langue d’interface, apparence, profil de connexion sans secret, sélection courante, paramètres IA, profils locaux de mapping                                                | Ne pas transporter les chemins ni l’identité du poste dans une archive                                                         |
| Stockage sécurisé du système    | Secrets SQL, clés API, secrets TLS                                                                                                                                          | Accès du processus principal uniquement, aucune trace dans IPC vers React, journaux ou archives                                |
| Données dérivées et temporaires | Index, miniatures, cache de requêtes, prévisualisations, calculs, brouillons et fichiers temporaires                                                                        | Recalculables ou privés. Séparer les décisions et justificatifs durables des caches                                            |

## Modèle logique proposé

Les clés entre parenthèses expriment des dépendances métier. Une clé de référentiel commune à toutes les entités est implicite dans une base. Les références entre référentiels sont interdites dans les données de travail.

- **Identités.** `Article(id)`, `Catalogue(id)` et `Appartenance(id, catalogue, article)` ont des identifiants opaques stables, par exemple UUID. Unicité du couple catalogue/article, même en cas de retrait réversible. L’article a de zéro à plusieurs appartenances. Une affectation retrouve l’identité retirée et préserve son journal. Réserver les anciens codes dans leur catalogue. Pour un identifiant externe, conserver système, périmètre, valeur et période, avec une seule cible de la portée annoncée.
- **Contenu.** Une version de texte porte propriétaire, champ, langue, contenu et révision source. Pour chaque champ, chercher d’abord la personnalisation de la langue demandée puis le commun de cette langue, avec repli contrôlé vers la langue de référence. Retirer une personnalisation restaure l’héritage. Toute écriture indique explicitement sa portée. Ne jamais recopier un texte hérité comme personnalisation implicite.
- **Classement.** `Famille(catalogue, id, parent?)` forme une forêt sans cycle. `Classement(appartenance, famille, rôle)` impose un même catalogue, une seule occurrence par paire, zéro ou une principale en brouillon, une à la validation locale et plusieurs secondaires possibles. Toutes les profondeurs sont admises. Ajouter un enfant ne déplace aucun article. Filtrer un parent inclut ses affectations directes et ses descendants.
- **Technique.** `Définition(propriété, version)` référence unités, options et rôles versionnés. `Occurrence(article, propriété, id, versionDéfinition)` contient des cellules par rôle. Une preuve relie la révision du fait, sa source versionnée, l’extrait et sa localisation. Distinguer les calculs intrinsèques des calculs dépendant du catalogue. Un résultat contextuel ne remplace jamais la mesure commune.
- **Règles.** `Règle(catalogue, propriété, cible, version)` vise le catalogue par défaut, une famille ou une appartenance, exclusivement. Appliquer les surcharges de la racine à la famille principale puis à la fiche. Les secondaires servent au classement. Une exclusion laisse la valeur commune consultable comme exception, hors exigences et enrichissement ciblé. Le groupe Électricité ne rend pas l’impédance applicable. Préserver les règles explicites pour amplification, enceintes passives ou haut-parleurs sans généraliser à Audio ou aux consoles.
- **Origines et valeur.** `Déclaration(article, nature, pays, période, source)` permet plusieurs fabrications et justificatifs. `ClassementDouanier(article, territoire?, système, édition, code)` exige le territoire pour les compléments. `Valeur(appartenance, révision)` conserve les versions antérieures et distingue au plus une valeur courante.
- **Documents.** `Rattachement(article, document)` est multiple dans les deux sens. La sélection locale doit viser une version rattachée à l’article de cette appartenance. Au plus une image principale commune et un remplacement par appartenance. Un contenu binaire peut servir plusieurs versions distinctes.
- **Traçabilité.** Chaque objet modifiable possède une révision. Conserver pour chaque changement l’identité de l’opération, les versions avant/après, l’acteur, l’instant, le motif et les preuves. Une restauration écrit une nouvelle révision. Une validation locale référence les révisions commune, contextuelle et de règles examinées. Si une dépendance significative change, signaler la revue nécessaire avant publication, sans altérer la validation d’un autre catalogue pour une modification purement locale.

## Cycle de vie et publication

L’interface cible distingue **Référentiel articles** et **Catalogue courant**. La disposition graphique reste libre. Depuis le référentiel, créer une référence sans affectation est autorisé. Depuis le catalogue, une seule transaction peut créer la référence et son appartenance ou rattacher une référence existante. Afficher la portée d’une correction commune et les catalogues concernés avant confirmation.

| Axe indépendant            | Règle                                                                                                                                                                                                                                                                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Existence et archivage     | Initialiser avec au moins un catalogue, même vide. Protéger le dernier catalogue sous verrou de référentiel. Archiver globalement suspend les usages actifs. Restaurer conserve l’identité et impose une revue des liens                                                                                                                |
| Validation commune         | Brouillon, à revoir si nécessaire, validé. Vérifier nature, marque et SKU fabricant si requis, désignation, cohérence technique, poids et dimensions applicables finis et strictement positifs. Générique et Fabrication interne sans marque ni SKU possibles, immatériel sans mesures. Archivé reste un état distinct de la validation |
| Statut commercial          | Un modèle arrêté peut rester validé et actif                                                                                                                                                                                                                                                                                            |
| Appartenance et activation | Affectation possible en cours de constitution. Désactiver suspend les liens. Retirer conserve les données et le journal nécessaires à la restauration. Retirer le dernier rattachement conserve l’article                                                                                                                               |
| Validation contextuelle    | Vérifier code interne, famille principale, validité des secondaires, exigences locales, associations, montant et devise éventuels                                                                                                                                                                                                       |
| Visibilité éditoriale      | Masquer un article actif du public laisse les usages internes disponibles. Exiger article non archivé, appartenance active, visibilité, deux validations à jour et droits suffisants pour publier une fiche publique complète. Conserver les documents de travail avec avertissements                                                   |

Désactiver, masquer, retirer, archiver et restaurer sont des commandes distinctes. Avant suppression définitive, contrôler dans la transaction les appartenances, liens, historiques, preuves, médias et publications, présenter l’impact et exiger confirmation. Refuser si la conservation de dépendances n’est pas garantie. Retirer un catalogue ne doit jamais détruire ses articles communs ni les journaux d’autres catalogues. Aucune cascade silencieuse.

### Associations et conditionnements

Le dictionnaire commun extensible porte type, libellés FR/EN, orientation, inverse, réciprocité, attributs permis et contraintes. Types envisagés pour conditionnement, accessoire, compatibilité, montage, alternative, composition, complément et liens personnalisés. Prévoir les compositions imbriquées et les extensions sans imposer un éditeur général en V1.

`Association(id, catalogue, type, départ, arrivée, révision, état)` référence deux appartenances distinctes par clés composites incluant le même catalogue. Normaliser l’ordre des paires symétriques et déduire la réciproque. Interdire les doublons identiques et l’auto-référence. Chaque besoin et chaque ligne de composition ou de chargement cible uniquement des membres du même catalogue. Un conditionnement a ses propres dimensions extérieures et utiles et son poids à vide. La capacité maximale est un entier strictement positif porté par le lien, distinct du nombre utilisé dans une composition ou une simulation. Conserver le conditionnement préféré par contexte.

**Proposition de contrôle concurrent.** Sérialiser d’abord les mutations du graphe par catalogue. Relire les deux appartenances actives, les états globaux et les révisions sous la même protection. Vérifier les chemins transitifs de composition et de conditionnement, y compris les chemins mixtes de contenance, dans un sens canonique contenant → contenu. Une clé étrangère ne garantit pas l’activité. Doubler le contrôle métier par une protection en base sur les mutations de liens et d’états. Tester deux ajouts concurrents qui formeraient ensemble un cycle.

Désactiver une extrémité suspend immédiatement les liens concernés dans la même opération. Exclure les liens suspendus des nouveaux calculs et publications, signaler une composition incomplète et conserver les résultats historiques. Réactiver exige une revue des deux extrémités, des règles, capacités, doublons et cycles. Proposer la reprise explicite des liens valides, jamais celle d’un lien supprimé. Journaliser suspension, reprise et retrait.

**Cas témoin.** X8 est active dans A et B. LA12X et la caisse de quatre ne sont actives que dans A. La relation X8–LA12X et la capacité 4 sont propres à A. B refuse ces liens. Une correction commune du poids apparaît dans les deux vues, sans changer le code de B ni sa désignation personnalisée. Si B exclut l’impédance, la preuve reste accessible hors nomenclature.

### Origine, conformité et valeur

- Distinguer pays de la marque, pays de fabrication déclarés (zéro à plusieurs par article) et origine douanière déclarée. Ne rien déduire de l’un à l’autre. Documenter source, période, variante et justificatif de chaque déclaration. La provenance d’expédition est hors périmètre.
- Conserver en commun certifications, conformité et classement SH/HS à six chiffres si applicable. Pour chaque complément, associer article, territoire, système, édition ou période, code texte conservant ses zéros, codes additionnels éventuels, preuve et décision. Prévoir NC/CN à huit chiffres et TARIC à dix. Les suggestions automatiques exigent validation humaine. Pas de calcul de droits ou taxes, déclaration, détermination automatique d’origine préférentielle, gestion d’expédition ou synchronisation réglementaire en V1.
- Dans **Origine et douane**, une appartenance a au plus une valeur courante facultative et son historique. Montant décimal exact, devise ISO 4217 initialisée depuis le catalogue et modifiable, nature, date de référence, source facultative et visibilité. Natures envisagées — indicative, acquisition, remplacement, assurance, déclarée ou autre précisée. Conserver la devise des valeurs déjà saisies lors d’un changement de défaut. Un changement de devise ne convertit jamais le chiffre.
- Proposition de transport du montant en texte décimal canonique, conservation exacte de l’échelle, calcul décimal contrôlé et rendu FR/EN en dernier lieu. Distinguer absence et zéro. Limiter quantités et totaux aux compositions, besoins ou simulations, avec sous-totaux séparés par devise. Pas de quantité intrinsèque, tarification, remises, marges, TVA, facturation, amortissement ou valorisation de stock.

## Architecture applicative proposée

```mermaid
flowchart LR
    UI[React] --> P[Preload isolé et IPC typé]
    P --> M[Processus principal Electron]
    M --> S[Services applicatifs et règles métier]
    M --> C[Paramètres et coffre système]
    C --> CON[Connexions]
    S --> U[Contrats métier et unité de travail]
    U --> L[Adaptateur SQLite]
    U --> G[Adaptateur PostgreSQL]
    CON --> L
    CON --> G
    MIG[Migrations propres à chaque moteur] --> L
    MIG --> G
    S --> D[Stockage documentaire local ou partagé]
    S --> E[Mapping et adaptateurs CSV XLSX ODS]
    S --> A[Enrichissement et décisions]
    C --> A
    S --> F[Publication PDF]
    S --> B[Archives portables]
    B --> D
```

Le processus principal vérifie émetteur, session et périmètre. React reçoit des projections sérialisables et des diagnostics assainis. Les services pilotent les transactions, règles et décisions. Ne transmettre aucune donnée secrète aux journaux ou aux rapports d’erreur. Les adaptateurs possèdent SQL, connexions, contraintes, traduction des erreurs, délais et migrations. Les contrats sont asynchrones et expriment des opérations métier. Voir les [contrats et transitions](chantier-persistance-sqlite.md) et [l’inventaire SQLite](audit-persistance.md).

### Options de persistance

| Option                                                   | Avantages                                                                                                         | Limites et coûts                                                                                                                                               | Avis                                                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Pilotes natifs par moteur, SQL spécialisé                | Contrôle des transactions, index et capacités propres; bonne visibilité des performances                          | SQL et migrations répétés; plusieurs drivers et matrices packaging; le service ne peut plus être synchrone et identique                                        | À garder pour l’implémentation de chaque adaptateur, pas comme API métier |
| Ports/repositories internes avec adaptateurs spécialisés | Règles métier indépendantes, dépendances contenues, invariants testables par contrat, choix de dialecte explicite | Il faut extraire progressivement les requêtes et définir transaction, erreurs, pagination et opérations atomiques                                              | **Recommandé** comme frontière stable                                     |
| Query builder                                            | Typage et génération de dialecte, SQL encore contrôlable, abstraction moins haute qu’un ORM                       | Le builder ne gomme pas toutes les différences; migrations, recherche, transactions, drivers et packaging restent à qualifier                                  | À évaluer dans une tranche technique isolée avant dépendance              |
| ORM                                                      | Mapping relationnel et migrations peuvent accélérer des parcours courants                                         | Risque de masquer les transactions/scopes complexes et d’imposer un modèle; plusieurs adaptateurs/clients; poids, génération et packaging Electron à qualifier | Aucun choix recommandé sans prototype comparatif                          |

Préserver d’abord les règles métier, remplacer les signatures `DatabaseSync` par des contrats d’opérations et d’unités de travail au rythme des domaines, et garder l’adaptateur SQLite comme premier backend. Ne pas exposer un « handle SQL générique » aux services. Mesurer la complexité d’un second moteur sur un domaine représentatif avant d’arrêter builder/ORM/pilotes. Toute dépendance de pilote ou d’abstraction requiert évaluation de licence, maintenance, sécurité, Electron/macOS/Windows/Linux, secrets, TLS, migrations et tests de contrat.

### Concurrence et exploitation

Pour PostgreSQL, réserver une connexion par unité de travail, borner le pool, les attentes et l’annulation. Contrôler les versions attendues dans les écritures conditionnelles et vérifier les lignes affectées. En cas de conflit, restituer l’état courant et conserver le brouillon pour comparaison. Pour une opération mixte, vérifier aussi les versions des appartenances et du graphe touchés. Verrouiller dans un ordre stable, en particulier lors d’un archivage couvrant plusieurs catalogues. Une simple notification entre fenêtres ne couvre pas deux postes. Proposer une relecture des révisions à la reprise de focus et avant mutation ou publication, puis mesurer le besoin d’un rafraîchissement périodique.

Une coupure avant confirmation du commit peut laisser le résultat inconnu. Retrouver l’opération par identifiant stable et empreinte de commande après reconnexion, puis confirmer ou soumettre à reprise contrôlée. Interdire le rejeu aveugle. Traiter séparément délai, annulation, conflit, indisponibilité, intégrité, droits et schéma incompatible. Les transactions ne restent pas ouvertes pendant un dialogue, une requête IA, une copie de fichier ou un rendu PDF.

## Stockage documentaire V1

**Décision.** Gérer les fichiers hors SQL avec identifiants, empreintes SHA-256 et métadonnées en base. Un document peut décrire plusieurs articles. Une nouvelle version conserve l’ancienne, les liens, les crédits et les preuves. Détacher une sélection locale ne supprime aucun fichier. Une source d’enrichissement ne donne aucun droit de publication.

**Proposition.** Séparer `Document`, `VersionDocument`, `Contenu(empreinte, taille, clé relative)` et lien article-document. Une version peut être un lien externe sans fichier. Dédupliquer les octets identiques en vérifiant taille et empreinte, garder les métadonnées et droits par version. La sélection locale précise version, ordre, audience et image de remplacement. Appliquer les restrictions communes avant génération, signaler un refus et ne pas substituer silencieusement une image non autorisée. Garder la version effectivement publiée.

- **SQLite local** utiliserait un répertoire géré par référentiel. **PostgreSQL multiposte** utiliserait le même contrat avec un répertoire partagé administré. Un partage SMB monté par le système reste une proposition à étudier. Le choix du stockage partagé reste ouvert. Un identifiant de dépôt vérifié à l’ouverture permet de mapper des chemins de montage différents. Conserver en SQL uniquement des clés relatives dérivées par Gear42. Un cache client vérifié reste régénérable.
- Restreindre les droits du partage par comptes ou groupes, avec transport protégé, accès minimal et séparation lecture, ajout et administration. Refuser les chemins sortants, redirections et dépôts mal identifiés. Ne pas exposer les identifiants du montage à React. **Limite à vérifier** — une autorisation SQL ne protège pas un fichier accessible directement sur le partage. Pour la V1, recommander un périmètre de confiance commun aux lecteurs du dépôt. Si des utilisateurs doivent être isolés par document, qualifier des ACL cohérentes ou revoir le mode d’accès avant ouverture multiposte.
- Préparer les octets dans une zone temporaire du même dépôt, vérifier taille et empreinte, puis publier sans remplacement sous clé immuable. Vérifier la concurrence de deux publications identiques sur le partage réel. Enregistrer ensuite métadonnées et rattachements en transaction SQL courte. Si l’écriture SQL échoue, inventorier le contenu orphelin et le réconcilier avant toute purge explicite. La base et le partage ne forment pas une transaction distribuée.
- Si le partage manque, conserver le brouillon, signaler l’indisponibilité et bloquer les opérations exigeant les octets, dont la sauvegarde complète. Ne pas créer de dépôt local de substitution. Qualifier depuis deux postes les droits, la coupure pendant copie, la concurrence, le remplacement, la détection d’altération et la restauration. Stockage objet et gestion avancée après V1.

## Initialisation, sauvegarde et portabilité

Aucun catalogue de production n’existe d’après le responsable du projet. Les bases historiques de démonstration, test et qualification restent intactes. **Stratégie de transition validée** — créer dans une destination distincte un référentiel commun vierge et son premier catalogue, puis recréer les jeux synthétiques utiles. Autoriser une rupture maîtrisée avant V1. La migration historique n’est pas un prérequis. Le schéma commun aura dès sa première implémentation un versionnement et des migrations par moteur, avec contrôle de compatibilité, exclusivité de la mise à niveau, sauvegarde, vérification après migration et retour sur copie en cas d’échec. Ne pas affecter de numéro à ce stade.

Si une donnée ancienne mérite reprise, travailler sur copie isolée et produire une table de correspondance (catalogue source, identifiant local, identifiant cible). Prévisualiser variantes, historiques, preuves, médias, règles et relations, conserver les divergences séparées et demander une décision humaine traçable. Aucun rapprochement irréversible sur nom, marque ou SKU seuls. Vérifier décomptes, orphelins et empreintes avant adoption. Pas d’assistant de consolidation historique prévu.

| Opération                       | Contenu et résultat                                                                                                                                                                                                         |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sauvegarde native               | Procédure d’exploitation spécifique au moteur, coordonnée avec le dépôt documentaire. Le format SQLite actuel ne couvre pas PostgreSQL                                                                                      |
| Sauvegarde portable Gear42      | État logique complet du référentiel, catalogues, dictionnaires et versions, identités, appartenances, liens, révisions, sources et décisions, médias, documents, crédits, droits et réglages métier                         |
| Archive autonome d’un catalogue | Fermeture des dépendances du catalogue, y compris définitions, valeurs communes nécessaires, preuves et versions documentaires. Exclure les données locales des autres catalogues. Ne jamais l’ouvrir comme base de travail |
| Transfert entre moteurs         | Export logique puis restauration contrôlée sur une cible vierge. Qualifier les deux sens et l’aller-retour complet sans perte d’identité                                                                                    |
| Échanges tabulaires             | Projection et mises à jour sélectionnées. Aucune garantie de restauration complète                                                                                                                                          |

**Protocole proposé.** Produire un instantané logique cohérent et figer la liste des versions de fichiers immuables référencées. Empêcher leur purge pendant la copie. Manifeste avec version de format indépendante du schéma, portée, identifiants, révisions, inventaire, tailles et empreintes. Vérifier chaque fichier et distinguer un lien distant d’un original géré. Si une dépendance obligatoire manque ou si sa diffusion est interdite, refuser de qualifier l’archive d’autonome. Exclure chemins de poste, caches, clés, secrets et profils de connexion.

Restaurer dans une base et un dépôt isolés. Contrôler version, chemins, intégrité, références, révisions et droits avant sélection explicite de la nouvelle cible. Comparer les projections canoniques, pas les fichiers SQL. Pour réimporter un catalogue ou une ancienne version, présenter les écarts de portée commune et locale, conserver les deux historiques et interdire tout écrasement implicite. Revenir à la source conservée en cas d’échec avant bascule. Après de nouvelles écritures, une bascule inverse exige un nouveau transfert vérifié.

## Configuration et menus

### Configuration générale

Une fenêtre dédiée, accessible depuis le menu natif, doit être hors du catalogue courant et séparer : préférences utilisateur (langue, apparence), connexion au référentiel, réglages propres au référentiel/catalogue, configuration d’enrichissement et secrets. Le choix du moteur est distinct du catalogue actif; une connexion contient plusieurs catalogues. Le renderer reçoit des états expurgés (configuré, testé, erreur), jamais mot de passe, DSN sensible ou clé.

SQLite par défaut avec choix de l’emplacement. Pour PostgreSQL, prévoir serveur, port, base, utilisateur, authentification sécurisée et paramètres TLS avec contrôle du serveur. Saisir les secrets via un mécanisme sécurisé hors renderer. Le test de connexion distingue paramètres, accessibilité, authentification, permissions, compatibilité du schéma, initialisation et accès au dépôt documentaire.

Séparer ouverture d’un référentiel existant, initialisation explicitement autorisée et transfert entre moteurs. Modifier la configuration ne crée ni ne migre de base. Protéger les brouillons avant un changement de référentiel. Sans connexion valide, maintenir l’accès aux paramètres, expliquer la panne et proposer reconnexion ou fermeture, sans repli silencieux. N’afficher comme utilisables que les moteurs installés et qualifiés.

LangSearch et OpenAI sont aujourd’hui configurés dans Référentiels (modèle via préférence `userData`, clés via stockage sécurisé); la préférence de modèle est globale à l’installation et la clé n’est pas dans le renderer. Déplacer leur accès visuel dans Paramètres doit réutiliser ces services et leurs protections. LangSearch et OpenAI restent les fournisseurs V1, sans exclusivité structurelle. Fournisseurs distants ou locaux configurables, choix avancé des modèles, paramètres d’analyse, consultation et personnalisation des prompts sont reportés après V1. Aucun fournisseur, clé ou appel réel n’est ajouté dans le présent chantier.

### Barre de menus native

Le menu de [main.ts](../desktop/main.ts) propose actuellement À propos et Quitter, les échanges CSV/XLSX et les menus Édition, Vue et Fenêtre. La V1 doit donner accès aux paramètres et aux commandes de création d’article et de catalogue, de sauvegarde et de restauration.

Organisation recommandée en FR/EN selon les conventions de chaque système. Regrouper les créations et transferts dans Fichier avec une portée explicite (référentiel, catalogue ou sélection). Réserver Catalogue à la sélection, aux propriétés, aux références actives, aux familles et à la nomenclature. Donner un seul accès à Configuration ou Paramètres. Conserver les commandes natives d’édition et de fenêtre et prévoir l’aide. Réutiliser les mêmes actions IPC que l’interface et tenir compte de la connexion, du catalogue, de la sélection, des fenêtres modales et des brouillons.

## Formats, adaptateurs et mapping

| Format                 | État observé                                           | Décision/cible                                        |
| ---------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| CSV                    | Implémenté, import/export et parcours testé            | Maintenir l’adaptateur                                |
| XLSX                   | Implémenté derrière worker, limites et tests existants | Maintenir l’adaptateur                                |
| ODS                    | Aucun adaptateur, menu ou test trouvé                  | Obligatoire en V1, adaptateur à réaliser et qualifier |
| XLS binaire historique | Lecteur refuse les fichiers binaires/renommés          | Hors périmètre, pas de dépendance ajoutée             |

La passe de complétude CSV/XLSX doit couvrir les dimensions et motifs d’identification manquants, sans inventer des correspondances fabricant ni écraser silencieusement les vides. Elle devra se faire avec le mapping et le modèle commun conçus ensemble, pas par un second format métier provisoire. Préserver PDF, médias et archives Gear42, distincts des tableurs.

Pipeline d’import proposé : adaptateur lecteur (dialecte, feuille, encodage, limites, cellules) → table canonique (texte/nombres/formules contrôlées) → mapping versionné → normalisation/unité → rapprochement d’identités → validation métier → prévisualisation des créations/modifications/affectations/conflits → action transactionnelle du service → rapport. Avant confirmation, signaler les catalogues affectés, les conflits et les conversions. Revérifier les révisions en transaction et produire un rapport par ligne, y compris les rejets et l’annulation du lot. À l’export, partir d’une projection autorisée, appliquer le mapping puis l’adaptateur choisi.

Le mapping doit ignorer une colonne explicitement, détecter les colonnes ambiguës, préserver identifiants texte et zéros initiaux, signaler conversions, distinguer absent/vide/effacement/0/faux/non applicable, permettre des conversions unitaires explicites et ne jamais intégrer stock/disponibilité. Les profils peuvent être réutilisés entre formats s’ils produisent la même représentation intermédiaire; leurs versions de mapping et prévisualisations doivent rester traçables. XLSX/ODS : feuille, types/cellules, valeurs calculées et refus de macro/liens exécutables; CSV avec séparateur, BOM, encodage, guillemets et multilignes. Traiter les décimales selon le format explicite, sans évaluer les formules ni charger un lien externe. Aucun contenu externe ne doit être exécuté.

## Enrichissement, publication et API

Préserver le dossier documentaire commun aux recherches Web officielles ou élargies, aux fichiers et aux extraits manuels. La lecture PDF/TXT/CSV/TSV et l’extraction déterministe restent locales. Seule l’analyse demandée transmet les extraits sélectionnés au modèle avec le contexte nécessaire. Un PDF seul ne nécessite aucune recherche Web. Conserver les limites du [protocole](protocole-recette.md), la provenance et la validation humaine des contradictions et conversions. Les propositions physiques alimentent les champs intrinsèques. Seul l’enregistrement explicite applique les décisions.

Pour la cible, inclure dans la clé de cache identité et révision communes, contexte local lorsqu’il intervient, versions du dictionnaire et des règles, cibles, modèle et empreintes des extraits retenus. Revérifier les versions au retour et à l’écriture. Une découverte acceptée alimente le dictionnaire commun, son applicabilité reste locale. La publication doit mémoriser les versions communes et locales, la langue, l’audience, les droits et crédits utilisés. Une réédition vérifie à nouveau les droits en vigueur.

L’API V2/V3 pourra exposer identifiants, catalogues, références, propriétés et unités versionnées, révisions, provenance et associations autorisées. Prévoir contrats versionnés, autorisations, changements différentiels et archivages. Gear42 reste source des données techniques validées. Aucun écrasement silencieux par un consommateur, aucune obligation de synchronisation bidirectionnelle.

## Points à valider avant les étapes concernées

1. **Accès multiposte.** Fixer les rôles d’administration, d’édition commune et de publication, ainsi que le périmètre de confiance documentaire. Tester les droits effectifs sur un partage administré avant de promettre ce mode de déploiement.
2. **Identité des variantes.** Pour les futurs rapprochements, distinguer variante technique et simple révision de documentation. Par défaut, conserver des identités séparées en cas d’incertitude et demander un rapprochement explicite.
3. **Transport et reprise.** Spécifier le conteneur portable, sa compatibilité, les exigences d’authenticité au-delà des contrôles d’intégrité et le traitement des preuves dont la diffusion est restreinte. Refuser une restauration incomplète présentée comme complète.

Le choix du pilote PostgreSQL et les seuils de performance dépendent d’essais sur les plateformes visées. Ces questions ne bloquent pas la préparation du [chantier SQLite](chantier-persistance-sqlite.md). Le [plan de qualification](protocole-recette.md) distingue les preuves disponibles et les scénarios futurs.
