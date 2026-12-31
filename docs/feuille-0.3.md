# Gear42 0.3.0 — Dictionnaire technique et gestion des propriétés

**Objectif** — Pouvoir définir une caractéristique dans un catalogue, l’appliquer à une famille ou à une fiche, puis retrouver après redémarrage sa valeur, son origine et ses usages dans toute la fiche.

Les [décisions de conception](conception.md) et les principes validés des fiches liées restent la référence. La feuille de route et son ordre sont validés. Les dix étapes ont été vérifiées en local. Voir le [modèle validé et les essais de migration](modele-0.3.md). Voir le [guide des lots 5 à 10](technique-0.3.md) et le [bilan de recette](../ROADMAP.md#recette-finale-locale-de-la-030).

## Point de départ et limites

La 0.2.0 utilise le schéma SQLite 3. Seule l’impédance persiste dans Technique. Le poids net appartient à Logistique. Présentation conserve déjà des références par UUID. Les autres exemples en mémoire, y compris les révisions fictives de la X8, ne constituent pas des données à migrer.

Conserver les [interactions de Technique](technique.md) et le brouillon commun. Les services métier déterminent les règles et la valeur retenue. L’adaptateur SQLite assure les transactions et migrations versionnées. Electron expose des opérations contrôlées au rendu React, sans accès direct aux fichiers ni au SQL.

Les calculs restent internes à une fiche. Les associations et calculs de colisage relèvent de la 0.4, la gestion des fichiers de la 0.5, les imports de la 0.6, la production PDF et le contrôle final de publication de la 0.7, l’enrichissement de la 0.8.

## Ordre de réalisation validé

### 1. Modèle et reprise du schéma 3 ✅

- Décrire les relations, identités stables et contraintes du [dictionnaire](dictionnaire.md), des règles, occurrences, cellules et révisions. Distinguer définition partagée, réglage applicable et valeur d’article.
- Livrer un premier parcours complet avec l’impédance. Réutiliser les UUID de [Présentation](presentation-0.2.md), conserver le poids net dans Logistique et garantir une seule source modifiable par mesure. Préserver la lecture des anciennes révisions.
- Prévoir sauvegarde, migration transactionnelle, contrôles d’intégrité et reprise sur échec selon le [protocole existant](migration-0.2.md).
- **Recette** — Migrer deux catalogues fictifs, avec et sans impédance. Vérifier 8 Ω, absence, poids, textes FR/EN et historique. Modifier puis rouvrir deux fois sans doublon ni révision parasite. Simuler un échec et vérifier la sauvegarde.

### 2. Administration du dictionnaire par catalogue ✅

- Depuis Référentiels, créer, rechercher et modifier groupes et définitions FR/EN. Couvrir texte traduisible, entier, décimal, booléen, choix et composé. Configurer les comportements compatibles avec chaque type.
- Gérer les [listes partagées](listes-et-occurrences.md), codes, synonymes, traductions, restrictions, archivage et fusion. Montrer les usages concernés avant toute modification collective. Empêcher une réinterprétation silencieuse des valeurs existantes.
- **Recette** — Partager une liste entre deux définitions. Restreindre une famille, renommer puis archiver une option sans perdre les anciennes réponses. Vérifier la création depuis la fiche uniquement en mode extensible et l’isolation entre catalogues.

### 3. Mesures et contrôles numériques ✅

- Gérer [grandeurs et unités](unites.md) personnalisables, facteurs fournis protégés, conversions compatibles et précisions distinctes. Conserver saisie originale et mesure normalisée. Distinguer conversion et correction d’unité.
- Implémenter les [comparaisons et tolérances](comparaisons.md), bornes ouvertes ou fermées et écarts absolus ou relatifs. Partager le formatage entre les vues.
- **Recette** — Comparer 48 kHz et 48 000 Hz, tester une conversion avec décalage, refuser une grandeur incompatible. Vérifier une tolérance asymétrique et une borne exclue sans arrondi intermédiaire en FR et EN.

### 4. Nomenclature et reclassement ✅

- Appliquer l’[héritage](heritage.md) réglage par réglage depuis la racine jusqu’à la famille principale puis à l’article. Exposer l’origine des réglages, les exclusions réversibles et les ajouts directs.
- Prévisualiser dans Identification les changements, incompatibilités et valeurs déplacées dans « Exceptions ». Enregistrer classement, décisions et journal ensemble.
- **Recette** — Surcharger uniquement l’unité dans une sous-famille. Ajouter une famille secondaire sans effet technique. Reclasser, annuler puis confirmer et revenir à la famille initiale sans perte ni doublon.

### 5. Saisie et occurrences persistantes ✅

- Remplacer les exemples en mémoire par les propriétés applicables. Conserver recherche, groupes repliables, masquage des champs vides en lecture et abandon du brouillon. Intégrer la sélection des données techniques à la duplication.
- Gérer les [occurrences](listes-et-occurrences.md) ordonnées par UUID, composés à un niveau, rôles, cardinalités et clés d’unicité. Journaliser les changements dès la première écriture.
- **Recette** — Dupliquer, déplacer et retirer un connecteur. Vérifier l’indépendance des copies, les identités après réouverture et la conservation des lignes si le maximum diminue. Distinguer zéro, faux et absence.

### 6. Provenance et protection ✅

- Relier chaque révision de valeur, ligne ou cellule à ses [sources et justificatifs](provenance.md). Distinguer acquisition, confiance et vérification humaine. Tracer les conflits et cibler les réexamens.
- Faire respecter les verrous par les services métier, y compris lors des opérations collectives. Exiger un motif de déverrouillage.
- **Recette** — Partager une preuve entre deux valeurs, en changer la version et retrouver l’ancienne. Bloquer le retrait d’une ligne contenant une cellule verrouillée. Vérifier le journal après déverrouillage.

### 7. Calculs et surcharges ✅

- Proposer un [éditeur guidé](calculs.md) sans code libre. Vérifier types, unités, sélection des occurrences, agrégations et cycles après héritage. Recalculer les dépendances dans l’ordre et expliquer les résultats indisponibles.
- Conserver formule versionnée, entrées utilisées, résultat automatique et éventuelle surcharge motivée, interdite par défaut.
- **Recette** — Refuser un cycle indirect. Modifier une entrée sous surcharge autorisée, vérifier le nouveau calcul et la demande de réexamen, puis revenir au résultat automatique.

### 8. KPI, complétude et validation ✅

- Relier les [KPI et indicateurs](indicateurs.md) de famille et d’article à la valeur retenue. Naviguer depuis la Vue d’ensemble vers la propriété source.
- Actualiser séparément les compteurs obligatoires et attendus par groupe et par fiche. Traiter les facultatifs, les sans objet et les exigences de preuve. Distinguer avertissements, blocages de validation et erreurs de saisie.
- **Recette** — Enregistrer un brouillon incomplet. Vérifier qu’une obligation manquante bloque la validation et que 100 % ne valide jamais automatiquement. Contrôler le retour à « À vérifier » après changement significatif.

### 9. Présentation et recherche technique ✅

- Étendre l’insertion et la résolution de `property` et `ifPresent` au dictionnaire dans l’[aperçu](presentation-0.2.md). Définir la restitution des occurrences par identité ou agrégation explicite. Signaler les références rompues.
- Combiner filtres existants et critères techniques normalisés. Séparer marge de recherche et tolérance enregistrée, critères sur une même ligne et agrégations.
- **Recette** — Vérifier dans le brouillon puis après réouverture la concordance entre Technique, KPI et aperçu FR/EN. Omettre un bloc absent sans examiner ses enfants. Signaler un champ requis absent. Réordonner puis retirer une ligne référencée. Deux lignes de quatre sorties ne satisfont pas huit sorties par ligne.

### 10. Comparaison et restauration sélective ✅

- Étendre le [journal de fiche](historique.md) aux filtres techniques, à la comparaison par UUID et rôle et à la reprise d’une cellule, ligne ou valeur. Montrer les changements intermédiaires et prévisualiser toutes les conséquences.
- Recontrôler les règles actuelles, verrous et conflits de révision. Préserver le brouillon et les preuves datées. Exiger un motif et créer une seule nouvelle révision avec les effets dérivés.
- **Recette** — Restaurer une cellule après permutation des lignes sans écraser une autre modification. Refuser une reprise incompatible ou concurrente sans écriture partielle.

## Conditions de livraison

À chaque lot, compléter les tests métier ciblés, les essais SQLite sur disque et la documentation concernée. Ajouter progressivement un parcours Electron Technique sur profil temporaire. Utiliser uniquement des exemples fictifs ou fournis.

Avant de proposer la version 0.3.0, consigner dans la [feuille de route](../ROADMAP.md) les résultats, l’environnement et les écarts éventuels.

- [x] Vérifier création neuve, migration depuis les schémas 1, 2 et 3, refus d’un schéma futur, sauvegarde et reprise après interruption.
- [x] Rejouer les dix recettes, y compris redémarrage, isolation des catalogues, conflit multifenêtre et verrou SQLite sans perte du brouillon.
- [x] Exécuter `npm test`, `npm run build`, les [trois parcours Electron existants](../README.md#vérifications-sur-macos-arm64) et le nouveau parcours Technique en FR/EN.
- [x] Actualiser le README, retirer les mentions de simulation devenues caduques et documenter les limites restantes avant le jalon local.
