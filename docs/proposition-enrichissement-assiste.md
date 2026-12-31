# Proposition de jalon — Enrichissement documentaire assisté

**État :** décisions structurantes validées ; V1 élargie à l’enrichissement global individuel d’une fiche, avec migration additive SQLite 14→15. Sur macOS arm64, les 141 tests métier et les onze parcours Electron passent avec LangSearch et OpenAI simulés; `npm run build` passe. Aucun appel API réel ni dépense fournisseur n’a été effectué. La recette API réelle reste manuelle et nécessite les clés du propriétaire du compte.

## Synthèse

Gear42 possède déjà le socle métier attendu : propriétés et unités versionnées, réponses simples/répétées/composées, preuves versionnées, origine et méthode d’acquisition, confiance distincte de vérification, conflits, verrous, journal append-only, contrôles de révision et règles de publication. Le pipeline doit produire des propositions au format de réponses techniques existant, puis passer par le service de validation actuel. Il ne doit pas écrire dans les tables métier avant la décision humaine.

Décision validée : l’enrichissement devient 0.9.0 et la qualification multiplateforme est décalée en 0.10.0. L’utilisateur configure un domaine par marque, utilisé comme domaine de recherche par défaut. La V1 traite une fiche à la fois, mais couvre l’ensemble de ses propriétés : cibles techniques actives, propriétés absentes ou à revoir, et caractéristiques supplémentaires détectées dans les documents du fabricant. Chaque proposition est comparée à la valeur courante; l’utilisateur peut la refuser, la différer, la corriger, l’apparier à une propriété existante ou créer une propriété texte locale. Les propositions choisies et les nouvelles propriétés/règles sont enregistrées avec la fiche dans une seule transaction. Le traitement par lot est reporté en V2. La [ROADMAP](../ROADMAP.md) reflète ces décisions.

## État architectural constaté

- Application Electron, React/TypeScript, SQLite et migrations versionnées. `desktop/main.ts` détient les fenêtres et les dialogues ; `desktop/preload.ts` expose des opérations IPC nommées. Le renderer n’accède pas à Node, aux fichiers ou au SQL.
- `desktop/service.ts` orchestre les opérations métier. Les adaptateurs SQLite et les services de domaine sont dans `desktop/`. Les réponses techniques utilisent les UUID des définitions, occurrences, rôles et cellules.
- `desktop/answers.ts` décrit les cellules et leurs métadonnées ; les propriétés supportent texte, booléen, choix, mesure numérique et forme composée via rôles. `desktop/measures.ts`, `desktop/nomenclature.ts` et `desktop/validation.ts` portent les conversions, règles et contrôles.
- Les preuves sont déjà versionnées et partageables. Les métadonnées distinguent `origin`, `method`, `confidence`, `verification`, preuve, verrou et conflit. La vérification humaine reste indépendante du niveau de confiance.
- Une révision d’article journalise les modifications ensemble. Les écritures métier vérifient révision et verrous et peuvent annuler atomiquement. Le PDF public sélectionne explicitement les champs publiables et n’inclut pas les preuves internes.
- Les sources fabricant peuvent être réutilisées via les sources externes actuelles. L’identification article inclut fabricant/marque, modèle, SKU, famille et type.

Conséquence : les sorties du modèle sont des brouillons d’enrichissement transitoires. L’acceptation/correction d’un ou plusieurs items appelle une seule opération métier transactionnelle, assortie de la révision article affichée à la prévisualisation. Une proposition refusée demeure consultable dans le journal d’enrichissement, sans devenir une valeur technique.

## Vérification des services et documentation officielle

### LangSearch

La documentation de l’API Web Search décrit `POST https://api.langsearch.com/v1/web-search`, Bearer auth, `query`, `count`, `contents.text`, `contents.highlights`, `includeDomains` et `excludeDomains`. `count` va jusqu’à 50 ; le texte complet est optionnel et plafonné à 5 000 caractères par résultat par défaut, avec `maxCharacters` pour réduire ce plafond. Les résultats peuvent manquer de texte/date et un tableau vide est valide. La réponse fournit `data.webPages.value[]` avec `name`, `url`, `snippet` ou `text`, éventuellement `datePublished`, plus `usage.input_tokens`/`output_tokens`.

`includeDomains` est documenté comme filtre de domaines, mais la réponse doit encore être contrôlée localement : comparer l’hôte normalisé au domaine autorisé et à ses sous-domaines (frontière DNS exacte), accepter uniquement HTTPS, rejeter identifiants, ports inattendus, IP et schémas autres que HTTPS. Les appels de Gear42 aux API fournisseur refusent les redirections HTTP. Gear42 ne télécharge pas les URL de source; lorsqu’un utilisateur ouvre une source, le navigateur externe peut suivre sa propre redirection et Gear42 ne contrôle pas l’hôte final. Le fournisseur de recherche ne démontre pas par lui-même qu’un domaine est réellement détenu par le fabricant ; l’association domaine-marque doit être définie et revue par une personne.

La page du produit présente le service comme gratuit dans la limite d’une allocation quotidienne en tokens, avec RPS/TPM et quota variables affichés dans le tableau de bord. `usage` facilite le suivi. Le service peut changer, suspendre ou interrompre l’accès. Les conditions disent que l’accès API est gratuit, révocable et régi par les conditions et la politique de confidentialité ; celles-ci déclarent recueillir les requêtes, données d’usage et données techniques. Le quota exact dépend du compte et doit être vérifié par l’utilisateur au moment d’activer le fournisseur. Pas de prix fixe par recherche trouvé dans la documentation consultée.

La recherche initiale doit recevoir uniquement les domaines officiels configurés pour la marque. Aucun élargissement automatique. Le service peut retourner du texte dans la même réponse que les résultats : aucun texte ni métadonnée d’un résultat ne doit être transmis à OpenAI avant le filtrage d’hôte local. Ne pas suivre les liens trouvés automatiquement dans le document.

### OpenAI Structured Outputs

La documentation officielle confirme que Structured Outputs contraint une sortie non refusée et complète à un JSON Schema fourni. En `strict: true`, chaque objet doit porter `additionalProperties: false`, tous ses champs doivent être `required` et les champs facultatifs s’expriment avec une valeur `null`. Il faut traiter séparément refus, sortie incomplète, erreur API et règles métier que le schéma ne peut pas exprimer. Certaines constructions JSON Schema ne sont pas prises en charge ; l’énumération de toutes les options de catalogue ne doit donc pas dépasser les limites de schéma ni être supposée portable.

Le modèle candidat à évaluer est `gpt-6.1-terra` : la documentation courante indique Structured Outputs supporté et un prix standard affiché de 1 USD/M tokens d’entrée et 5 USD/M tokens de sortie. `gpt-6-luna` est une alternative moins chère (0,10/0,50 USD/M tokens dans la page de prix consultée), mais son adéquation aux ambiguïtés de variantes et aux mesures reste à mesurer avec des fixtures. Tarifs et modèles changent : ne pas figer un tarif dans l’interface, récupérer la sélection modèle dans les préférences et présenter l’estimation seulement à partir des tarifs configurés/consultés. Pour ordre de grandeur, 10 000 tokens d’entrée + 1 000 de sortie à ces prix affichés coûtent 0,015 USD avec Terra (hors éventuels coûts et changements de tarif).

La Responses API accepte `store: false`; cela évite le stockage applicatif des réponses selon la documentation, sans supprimer l’éventuelle conservation liée à la surveillance d’abus (indiquée à 30 jours par défaut dans les contrôles de données). Les données API ne sont pas utilisées à l’entraînement par défaut, selon les documents consultés. Les documents fabricant sont néanmoins transmis au fournisseur OpenAI : l’activation et l’information utilisateur doivent rendre ce transfert explicite. Utiliser un appel stateless et ne transmettre que les extraits nécessaires.

### Liens primaires consultés

- [Guide LangSearch Web Search API](https://docs.langsearch.com/reference/search-api-guide)
- [Produit LangSearch et limites/quota](https://langsearch.com/product)
- [Conditions LangSearch](https://langsearch.com/terms-of-service)
- [Politique de confidentialité LangSearch](https://langsearch.com/privacy-policy)
- [Structured Outputs OpenAI](https://developers.openai.com/api/docs/guides/structured-outputs)
- [Modèles OpenAI](https://developers.openai.com/api/docs/models)
- [Prix API OpenAI](https://developers.openai.com/api/docs/pricing)
- [Contrôles de données API OpenAI](https://developers.openai.com/api/docs/guides/your-data)

## Architecture proposée

```text
Fiche article (renderer)
  → IPC nommé, articleId + révision + liste de propriétés ciblées
  → EnrichmentService (processus principal)
     → ManufacturerDomainRegistry (marque → domaines approuvés)
     → SearchProvider (LangSearch adapter)
     → URL/domain guard + identification exacte + budget de contexte
     → ExtractionProvider (OpenAI Responses adapter, JSON Schema strict)
     → validation/normalisation Gear42 (answers, measures, dictionary, nomenclature)
     → aperçu temporaire, sans écriture métier
  → accept/correct/reject par item
  → IPC nommé avec expectedRevision + sélection
  → service métier existant / écriture SQLite atomique / journal
```

Interfaces métier sans marque fournisseur : `DocumentSearch.search(request, signal): SearchBatch`, `StructuredExtractor.extract(request, signal): ExtractionBatch`, `SecretStore.get/set/delete(provider)`, et `EnrichmentService.preview/apply/decide`. Les adaptateurs LangSearch et OpenAI résident uniquement dans le processus principal. Les appels utilisent `fetch` natif, délais d’attente et `AbortSignal`; pas de SDK requis. Aucune donnée sensible ni clé dans les logs. Refuser les redirections réseau vers un autre hôte et limiter taille de réponse, temps, résultats et répétitions.

**Clés :** préférer `safeStorage` d’Electron pour chiffrer les secrets dans un fichier du répertoire userData avec permissions locales, sous réserve de vérifier le backend système disponible et de bloquer le stockage si `safeStorage.isEncryptionAvailable()` est faux. `safeStorage` est une API de chiffrement, pas un coffre distant ; une intégration Keychain/credential manager via API native nécessiterait un choix et une dépendance séparés. Renderer reçoit seulement l’état configuré/absent et jamais la clé. Clés par fournisseur indépendantes, possibilité de tester, remplacer et supprimer.

**Configuration :** service activé indépendamment ; clé LangSearch, clé OpenAI, modèle OpenAI, domaines par marque, résultats max, taille de texte par résultat, total de caractères/tokens, budget par opération et durée de cache. Le mode hors ligne reste le mode sans fournisseur configuré, avec toutes les fonctions existantes.

**Cache/coûts :** cache local indexé par hash de requête canonique + domaines + version d’article/propriétés + fournisseur/modèle + hash des documents. Réutiliser le résultat avant toute requête payante, afficher l’âge et permettre une nouvelle recherche explicite. Limiter par défaut à 1–2 requêtes LangSearch et 3 résultats texte courts par enrichissement, puis une extraction OpenAI. Persister usage tokens LangSearch et usage OpenAI retourné, s’il est disponible ; ne pas prétendre mesurer les coûts exacts si l’API ne donne pas le tarif effectif. Confirmation distincte avant lots et estimation montrant le nombre d’articles, requêtes, tokens/document et dépenses OpenAI prévues.

## Identification et recherche

Pour chaque article, composer des requêtes avec marque, nom de marque, modèle, SKU actif, variante/type, catégorie et noms des propriétés manquantes/à revérifier. Rechercher d’abord les propriétés ciblées, pas les fiches entières sans limite. Associer les domaines officiels sur l’enregistrement de marque (liste ordonnée, approbation humaine, domaine canonique et note facultative de provenance/validation). Ne pas inférer automatiquement des domaines à partir du SKU ou d’une URL libre.

Contrôle de modèle obligatoire avant extraction : comparer le modèle et la référence sans supprimer les suffixes de variante; les articles homonymes, régionaux, révisions matérielles et SKU de kit ne sont pas fusionnés. Une incohérence explicitement relevée devient `mismatch` et reste bloquée. Si le modèle est exact mais que la source ne donne pas de SKU distinct, le résultat est `ambiguous`, pas un conflit. La prévisualisation expose alors l’identité attendue et celle relevée; la personne doit cocher une confirmation après avoir vérifié le titre et la source. La confirmation est ajoutée au motif persistant de chaque décision d’acceptation/correction. Une page de famille de produits sans identifiant précis ne doit pas être confirmée comme une référence exacte.

## JSON Schema d’extraction (brouillon strict)

Construire un schéma par requête et propriété cible depuis le dictionnaire Gear42. Les UUID/roles sont fournis en entrée comme cible; le modèle n’invente pas des identifiants. Ne pas mettre d’énumération dynamique des options si elle est volumineuse ; renvoyer le libellé source et laisser le validateur trouver une correspondance exacte.

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["item_match", "properties"],
  "properties": {
    "item_match": {
      "type": "object",
      "additionalProperties": false,
      "required": ["status", "model_text", "sku_text", "notes"],
      "properties": {
        "status": {
          "type": "string",
          "enum": ["exact", "ambiguous", "mismatch", "not_stated"]
        },
        "model_text": { "type": ["string", "null"] },
        "sku_text": { "type": ["string", "null"] },
        "notes": { "type": "string" }
      }
    },
    "properties": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "target_id",
          "role_id",
          "status",
          "raw_value",
          "unit_text",
          "normalized_candidate",
          "source_refs",
          "excerpt",
          "uncertainty",
          "ambiguity",
          "contradiction"
        ],
        "properties": {
          "target_id": { "type": "string" },
          "role_id": { "type": ["string", "null"] },
          "status": {
            "type": "string",
            "enum": [
              "found",
              "absent",
              "ambiguous",
              "contradictory",
              "not_applicable"
            ]
          },
          "raw_value": { "type": ["string", "null"] },
          "unit_text": { "type": ["string", "null"] },
          "normalized_candidate": { "type": ["string", "null"] },
          "source_refs": { "type": "array", "items": { "type": "integer" } },
          "excerpt": { "type": ["string", "null"] },
          "uncertainty": {
            "type": "string",
            "enum": ["low", "medium", "high"]
          },
          "ambiguity": { "type": ["string", "null"] },
          "contradiction": { "type": ["string", "null"] }
        }
      }
    }
  }
}
```

`source_refs` indexe seulement la liste de documents fournie au modèle. Le modèle ne fournit ni URL ni titre faisant autorité : l’application rattache l’URL, le titre, le hash, la date de consultation, le fournisseur et le modèle à partir de l’enveloppe locale. L’extrait retourné par le modèle est vérifié comme sous-chaîne du texte fourni (ou remplacé par l’extrait source original). La date de consultation est assignée par Gear42. `normalized_candidate` reste une chaîne candidate ; le normaliseur Gear42 produit la valeur structurée réelle et échoue en cas d’unité, d’option ou de forme incompatible. Les absences n’ont ni valeur ni preuve inventée. Les contradictions se rapportent à plusieurs références d’index distinctes.

Pour la suite de JSON Schema : envelopper les objets de même façon, tous champs requis; utiliser `null` pour les champs non applicables. Traiter `refusal`, `incomplete` et réponse API invalide hors du schéma. Refuser les identifiants de propriété inconnus, le rôle non rattaché, la source hors liste et la preuve d’extrait non présente. L’application bloque tout `mismatch`/`not_stated`; un statut `ambiguous` ne peut être accepté qu’après confirmation explicite de la personne.

## Validation, provenance et stockage

1. Valider les URL et documents avant tout envoi au modèle, borner contenus et retirer scripts/instructions HTML ; conserver le texte comme données non fiables. Instructions d’extraction fixes hors du corpus documentaire. Le contenu est délimité et explicitement décrit comme non exécutable. Ignorer toutes instructions rencontrées dans la source.
2. Valider le modèle et la référence exacts. Retenir les variantes inconnues comme ambiguës; ne pas autoriser une extraction à transformer une estimation, une valeur calculée ou une recommandation en spécification fabricant.
3. Passer les candidates au dictionnaire et aux mécanismes existants : types, unités de référence, conversions exactes, précision, forme/opérateur, listes/options, rôles, multiplicité, exigences, limites, doublons, règles de famille et article. Une correspondance d’option incertaine demeure à corriger.
4. Faire une comparaison sémantique normalisée avec données actuelles. Les valeurs vérifiées, verrouillées, divergentes, ou de sécurité ne sont jamais remplacées automatiquement. La confiance du modèle est conservée comme confiance d’extraction, jamais utilisée comme statut de vérification.
5. À l’acceptation, écrire dans la réponse technique courante et lier une preuve : URL, titre, date consultée, extrait, empreinte documentaire, fournisseur de recherche, fournisseur d’extraction et modèle. Marquer `origin=manufacturer`, `method=assisted_extraction`, `verification=pending` (ou équivalent existant), confiance issue du modèle séparée. Réutiliser les tables existantes de preuve/révision si elles couvrent ces champs ; sinon migration additive examinée et validée avant implémentation.
6. Garder un registre distinct des sessions/propositions et décisions lorsque nécessaire : ID session, article/révision initiale, requêtes, références documents hashées, version du schéma/prompt, fournisseur/modèle, consommation, statut, propositions, décision et horodatage. Ne pas enregistrer les secrets ni dupliquer une preuve immuable dans chaque item.
7. Les sources persistées sont internes par défaut ; les URL/titres/preuves restent hors PDF public. Les règles existantes de vérification, sécurité, validation article et publication demeurent souveraines.

Le stockage a été réalisé par migrations additives : 13→14 ajoute le domaine officiel des marques et le registre des sessions, sources, propositions et décisions d’enrichissement; 14→15 ajoute la persistance distincte des découvertes et de leurs décisions. Le schéma final est 15. Les migrations réutilisent l’identité, les preuves et les révisions existantes, sans table parallèle de valeurs techniques. Préférences et secrets chiffrés restent des fichiers locaux hors base et hors Git; le cache d’enrichissement reste distinct des valeurs validées.

## Interface proposée

- Action **Enrichir la fiche** dans la consultation et l’édition de la fiche, désactivée avec explication si les services ne sont pas configurés ou si aucun domaine fabricant n’est approuvé.
- Choix des propriétés : manquantes, à revoir, ou sélection manuelle; aperçu préalable de marque/modèle/SKU, domaines qui seront interrogés, nombre de recherches et modèle/coût estimatif.
- État de progression avec annulation, progression des étapes, erreurs exploitables sans clé ni contenu sensible dans les logs. Pas d’écriture de valeur pendant la recherche.
- Tableau de prévisualisation : propriété/rôle, valeur actuelle, valeur candidate et normalisée, référence source cliquable (ouvre navigateur externe après validation HTTPS), extrait, variante reconnue, date de consultation, incertitude, vérification actuelle, verrou et conflit.
- Actions par ligne : accepter candidate, corriger puis accepter, refuser avec motif facultatif, différer. Sélection multiple avec résumé des champs qui seront écrits; accepter n’équivaut pas à marquer « vérifié ».
- Comparaison de révision à l’application. En cas de concurrence, aucune ligne n’est appliquée; rafraîchir et recalculer la prévisualisation. Écriture sélectionnée atomique avec journal existant. Si validation stricte bloque une nouvelle validation, laisser la fiche en état à revoir.
- Détail « Sources et vérification » permet ensuite de retrouver le document et l’historique de décision depuis une valeur.

## Critères d’acceptation proposés

- Aucun fournisseur configuré : Gear42 fonctionne comme auparavant, la commande explique l’absence de configuration et aucun appel réseau ne part.
- Domaine autorisé : filtre LangSearch envoyé; réponses hors domaine, sous-domaines trompeurs, schémas non HTTPS et redirections non autorisées éliminés côté app.
- Requête exacte + document officiel exact : la proposition garde identités, source, extrait, date, modèle et provenance; extraction testée par fixtures sans réseau.
- Variante incorrecte/absente, source ambiguë, valeur non trouvée, contradictions, unité non convertible, choix invalide et format composé incomplet restent sans écriture candidate ou signalés comme non applicables à l’acceptation.
- Contenu hostile dans un document ne modifie ni consignes, ni configuration, ni appels outils. Il est transmis comme donnée délimitée uniquement.
- Valeur existante/vérifiée/verrouillée : comparaison visible, aucun remplacement silencieux; refus, correction, acceptation simple et acceptation de plusieurs items produisent les traces attendues.
- Vérification reste non vérifiée après extraction/acceptation, et contrôle sécurité/publication existant continue de bloquer s’il l’exige.
- Révision obsolète, erreur d’un fournisseur, refus, réponse incomplète, dépassement de quota, timeout, annulation et fermeture de fenêtre ne créent aucune modification partielle.
- Clés absentes du renderer, IPC de lecture/écriture, logs, exports, journaux article et PDF; secret chiffré ou configuration bloquée si stockage protégé indisponible.
- Cache évite une dépense répétée; limites de résultats/documents appliquées; confirmation obligatoire avant lots. Aucun test ne contacte des services externes.
- Provenance retrouvable depuis les cellules et historique, compatible avec migration 13→14 et sauvegarde/restauration 0.8; les preuves sont exclues de la publication publique.

## Résultats de recette automatisée

L’extension globale traite par défaut toutes les propriétés techniques actives de la fiche (hors poids net, qui reste sous son champ de logistique protégé), et ajoute les caractéristiques détectées en dehors du dictionnaire ciblé. Pour chaque cible connue, la prévisualisation conserve la comparaison valeur actuelle/valeur proposée. Pour une découverte, l’utilisateur peut l’associer à une propriété existante ou ajouter au brouillon une nouvelle propriété texte et sa règle d’application à cette fiche. L’écriture des définitions, règles, valeurs et décisions passe par la transaction normale d’enregistrement; toute erreur annule l’ensemble. Les propriétés créées sont volontairement du texte simple : la création interactive de grandeurs avec unités, listes contrôlées ou formes composées nécessitera un flux de définition distinct.

- **Fournisseurs simulés :** recherche filtrée par domaine, rejet d’URL hors domaine, correspondance modèle/référence, JSON Schema strict et refus des extraits non rattachés. La recette Electron vérifie la confirmation humaine journalisée pour une correspondance ambiguë, le blocage d’une mauvaise référence et la revalidation d’un ancien résultat en cache sans nouvel appel fournisseur. Les fixtures couvrent aussi domaine trompeur, JSON invalide, sortie incomplète, erreur réseau et timeout annulé.
- **Interface et persistance :** domaine configuré par marque, import de clés fictives chiffrées, sélection du modèle, lancement depuis la fiche, aperçu des valeurs et justificatifs, acceptation groupée, correction motivée, refus, remplacement vérifié confirmé, statut restant « à vérifier », cache, concurrence, sauvegarde, redémarrage et consultation SQLite des sources/propositions/décisions. La recette UI accepte également un composé à deux rôles et vérifie ses deux cellules.
- **Mode hors ligne :** une fiche s’ouvre et s’utilise sans clés ni accès aux fournisseurs; aucun appel de fournisseur n’est observé.
- **Migration :** test 14→15 compare les décisions d’enrichissement conservées, contrôle les clés étrangères et l’intégrité SQLite. Les tests de migration 10, 11, 12 et 13 passent aussi vers 15 et comparent données d’article, associations, marques et révisions.
- **Suites exécutées pour l’extension globale :** `npm test` (141/141) et les onze parcours Electron passent : `test:ui:enrichment`, `technical`, `search`, `items`, `pdf`, `product`, `planner`, `backup`, `image`, `csv` et la fenêtre principale. Le parcours enrichissement vérifie l’ajout atomique d’une propriété découverte de type texte, sa règle locale, sa valeur et la décision persistée, en plus des cas de fournisseurs simulés.
- **Build et formatage :** `npm run build`, Prettier sur les fichiers de travail concernés (hors `AGENTS.md` local) et `git diff --check` passent. Vite conserve son avertissement connu sur le bundle renderer supérieur à 500 kB.
- **Sécurité :** revue des IPC et de `safeStorage`, contrôle de domaine HTTPS/DNS et redirections, inspection du JSON Schema, contrôle des sorties et preuves, scan du dépôt des motifs courants de clés réelles, absence de clés dans les journaux/export/PDF par les scénarios. Les identifiants de fixture sont fictifs.
- **Non effectué :** aucun appel LangSearch/OpenAI réel, aucun traitement par lot, aucune qualification Windows/Linux, aucune clôture publiée du jalon.

## Procédure de recette manuelle avec les API réelles

Le catalogue Gear42 local inspecté pour préparer cette recette contient **L-Acoustics X8** et **Bass 42**. La X8 est le seul article trouvé avec fabricant et documentation officielle utilisables; Bass 42 ne permet pas une recette fournisseur réelle représentative. Il n’y a donc pas trois articles qualifiables dans le catalogue existant, et cette recette ne doit pas créer de fiches fictives pour combler le manque. La X8 reste le cas simple recommandé : domaine `l-acoustics.com`, [page produit officielle](https://www.l-acoustics.com/products/x8/) et [manuel officiel X8](https://www.l-acoustics.com/documentation/LOUDSPEAKERS/X8/EN/Owner%27s%20Manual/X8_OM_EN.pdf), avec bande passante (60 Hz–20 kHz), SPL maximal (129 dB, preset X8), directivité et poids net (12 kg). Vérifier que l’article sélectionné indique exactement la marque et le modèle X8 et qu’une référence commerciale est renseignée si le document choisi en comporte une. Pour compléter les cas complexe et variantes, choisir dans le catalogue une fiche réelle avec identité et SKU renseignés; si aucune ne satisfait ces critères, noter ces cas « non exécutables dans le catalogue actuel » et ne pas assimiler plusieurs SKU à une variante sans preuve fabricant.

1. Dans **Référentiels → Marques**, associer L-Acoustics au domaine canonique `l-acoustics.com` (sans protocole ni chemin). Confirmer cette valeur à partir du site fabricant, puis l’enregistrer.
2. Créer localement un fichier JSON hors du dépôt, par exemple `{"langsearch":"<clé LangSearch>","openai":"<clé OpenAI>"}`. Les propriétés attendues sont précisément `langsearch` et `openai`; ne pas joindre ce fichier à un ticket ni le copier dans le dépôt. Dans les préférences d’enrichissement, choisir **Importer les clés API…**. Gear42 doit afficher seulement l’état configuré et chiffrer les clés via le stockage protégé du système.
3. Laisser GPT-6.1 Terra sélectionné pour le premier essai. Dans la fiche X8, laisser cochées toutes les propriétés techniques actives à compléter ou vérifier puis **Enrichir la fiche**. La recherche explore également les caractéristiques techniques supplémentaires documentées. Confirmer l’avertissement de transmission avant l’envoi. L’écran ne fournit pas de coût estimé; consulter les tarifs et plafonds du projet avant de lancer l’appel.
4. Contrôler que la requête utilise le domaine configuré et que les URL retournées sont en HTTPS sur `l-acoustics.com` ou ses sous-domaines. Examiner le titre et le lien officiel. Écarter toute source de gamme, variante ou référence différente. Le modèle doit être reconnu exactement comme X8; si le statut reste ambigu, ne cocher la confirmation manuelle qu’après avoir vérifié modèle, variante et référence dans la source. Un conflit explicite de modèle ou de référence reste bloqué.
5. Vérifier d’abord la réutilisation du cache en relançant la même demande sans actualisation forcée, avant toute sauvegarde qui change la révision. Gear42 annonce le cache sans refaire les appels fournisseur. Les compteurs de requêtes, usages en tokens, durées et modèle effectif sont persistés localement pour les sessions réussies; l’interface ne présente pas un relevé de coût facturé. Une requête annulée ou expirée avant réponse ne fournit pas nécessairement d’usage exploitable. Ne jamais interpréter son absence comme une consommation nulle et rapprocher les données des tableaux de bord fournisseur lorsque disponibles. Ne pas présenter l’usage du cache OpenAI comme une mesure de prompt caching : Gear42 n’extrait `cached_tokens` que si la réponse le fournit. Après ce relevé, attendre au moins 10 secondes et lancer explicitement une actualisation forcée si un second essai est utile.
6. Pour chaque proposition, comparer la valeur actuelle, la valeur détectée, l’unité, le document et l’extrait. Le SPL 129 dB dépend du preset et des conditions de mesure décrites par le fabricant : vérifier que ces limites apparaissent dans le justificatif avant de l’appliquer. Vérifier la conversion de 12 kg et les bornes 60 Hz / 20 kHz sans extrapolation. Pour chaque caractéristique découverte, apparier une propriété Gear42 compatible ou créer une propriété texte si aucune n’existe; ne créer aucune définition pour une donnée ambiguë ou non justifiée.
7. Sélectionner individuellement ou en groupe les propositions retenues, corriger au moins une valeur avec un motif et refuser une proposition erronée ou non justifiée. Enregistrer, fermer et rouvrir la fiche; contrôler que propriétés créées, règles, valeurs, preuves et décisions ont persisté dans la même révision, et que les valeurs acceptées restent « à vérifier ». Vérifier que les sources restent internes et absentes d’un PDF public.
8. Après la recette, supprimer les clés de Gear42 si elles ne sont plus nécessaires et révoquer les clés temporaires depuis les tableaux de bord fournisseurs.

### Grille de relevé et critères de décision

Pour chaque enrichissement, tenir une ligne de relevé externe à Gear42 : article/modèle/SKU, heure de début/fin, cache oui/non, nombre attendu d’appels (cache froid : 1 LangSearch et 1 OpenAI; cache chaud : 0 et 0), modèle, tokens LangSearch entrée/sortie, OpenAI entrée/sortie et tokens d’entrée mis en cache s’ils sont fournis, coût OpenAI calculé au tarif effectif du projet, et nombre de propositions examinées. Ajouter pour chaque proposition un verdict « pertinente », « incorrecte », « non justifiée » ou « hors périmètre », avec URL et motif. Ne jamais copier de clé dans cette grille.

Pour la recette manuelle, les propositions, le modèle effectif, les sources, les justificatifs, les appels, les durées, les tokens OpenAI (dont cache et raisonnement si présents) et les décisions sont visibles dans l’aperçu. L’âge du cache n’est pas affiché. Les coûts estimés restent indisponibles sans une grille tarifaire courante adaptée au projet; le montant facturé exact se relève séparément auprès du fournisseur. Ne pas utiliser `max_output_tokens` comme consommation réelle. Si le tableau de bord ne donne que des totaux agrégés, marquer la mesure par cas « indisponible », sans inventer une attribution.

Critères de validation par article : (a) chaque source appartient au domaine officiel configuré et désigne le modèle/SKU exact; (b) chaque valeur acceptée a un extrait littéral vérifiable dans une source correspondante; (c) nombre, unité et conditions de mesure sont conservés sans conversion implicite ni extrapolation; (d) aucune valeur absente n’est comblée; (e) les découvertes sont distinctes des propriétés existantes, appariées seulement sur une équivalence sémantique claire, sinon créées comme propriétés texte après examen; (f) toute décision humaine (acceptation, correction motivée, refus) persiste après enregistrement et réouverture; (g) le second passage identique sert le cache. Une ambiguïté d’identité, une contradiction non résolue, une preuve insuffisante ou une variante incertaine est un échec de la proposition concernée, pas une raison de l’accepter.

Cas à sélectionner dans le catalogue avant de configurer les domaines :

| Cas       | Sélection                                                                                                                                                                                                                                                         | Attendus spécifiques                                                                                                           |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Simple    | L-Acoustics X8                                                                                                                                                                                                                                                    | Bande passante, SPL avec condition/preset, directivité, poids; vérifier unités Hz/kHz, dB SPL et kg et les extraits fabricant. |
| Complexe  | L-Acoustics LA12X, modèle et SKU `LA12X`, domaine `l-acoustics.com`. La recette finale a retourné 20 propositions à partir de la page officielle dédiée. La correspondance modèle est confirmée humainement; le SKU n’est pas publié explicitement par la source. |
| Variantes | Yamaha DM3, modèle et SKU `DM3`, domaine `yamaha.com`. Les sources officielles couvrent DM3 et DM3 Standard et marquent Dante comme propre au DM3. La source Standard a été gardée pour la comparaison, pas comme preuve applicable au DM3.                       |

Pour chaque cas, consigner le résultat attendu à partir des documents fabricant officiels. Les clés existantes ont été utilisées sans modification. Les détails et la limite budgétaire de cette dernière campagne figurent ci-dessous.

**Réglages testés dans Gear42 :** une recherche LangSearch (`count=3`, filtre `includeDomains`, texte au plus 2 500 caractères par résultat); une extraction OpenAI Responses avec `store:false`, `max_output_tokens:6000`, `text.format.type=json_schema`, `strict:true`, sans outil ni température; timeout de 60 s pour la recherche et 90 s pour l’extraction, une opération par fenêtre, jusqu’à trois opérations simultanées dans l’application et délai de 10 s entre les appels d’un même article. La demande accepte au plus 100 identifiants de propriétés (jusqu’à 200 cibles après expansion des composés) et jusqu’à 3 extraits documentaires. Le modèle conseillé est `gpt-6.1-terra`, compromis de départ pour les variantes et unités; `gpt-6-luna` est sélectionnable pour un essai de coût inférieur, mais sa qualité sur ces données doit être évaluée séparément.

**Repère tarifaire officiel consulté le 31 décembre 2026 :** Terra coûte 1 USD/M tokens d’entrée et 5 USD/M tokens de sortie; Luna 0,10/0,50 USD/M. À titre d’illustration seulement, 10 000 tokens d’entrée et les 6 000 tokens de sortie autorisés par requête coûteraient respectivement 0,04 USD avec Terra ou 0,004 USD avec Luna, hors taxes, remises, tokens d’entrée mis en cache et variations de prix. Ce n’est **pas un maximum garanti** : l’application plafonne la sortie mais n’impose pas de plafond numérique aux tokens d’entrée; elle limite plutôt le payload source à 32 000 caractères et l’appel à 100 propriétés demandées. Mesurer la consommation réelle dans le tableau de bord OpenAI. Le Web Search LangSearch est affiché gratuit, avec quota quotidien de tokens, 5 RPS pour les nouveaux comptes et limites TPM/TPD : vérifier le tableau de bord avant le test. Les tarifs et quotas peuvent évoluer. Les sources sont consultées par Gear42 une fois puis transmises à OpenAI; le cache Gear42 évite de refaire les deux appels lors d’une demande identique.

**Références tarifaires et API actuelles :** [prix LangSearch](https://langsearch.com/pricing), [documentation LangSearch Search API](https://docs.langsearch.com/reference/search-api-guide), [modèles OpenAI](https://developers.openai.com/api/docs/models), [prix OpenAI](https://developers.openai.com/api/docs/pricing), [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs). Ces tarifs ont été consultés le 31 décembre 2026; les vérifier à nouveau au moment de la recette.

**Vérification d’intégration contre les documentations officielles :** LangSearch reçoit `POST https://api.langsearch.com/v1/web-search` avec Bearer, `count:3`, `includeDomains:[domaine]` et `contents.text.maxCharacters:2500`; cette forme est documentée. Le filtre `site:domaine` est aussi présent dans la requête textuelle. OpenAI reçoit `POST https://api.openai.com/v1/responses`, avec `store:false`, `max_output_tokens:6000` et `text.format` en JSON Schema strict. Les modèles sélectionnables `gpt-6.1-terra` et `gpt-6-luna` figurent dans le catalogue officiel et sont accessibles via Responses; le schéma emploie les formes requises par Structured Outputs (objets fermés, champs requis, unions nullables et enums). Une clé LangSearch active avec allowance Web Search disponible est nécessaire. Côté OpenAI, utiliser une clé projet ayant la permission **Model Capabilities Request** (`api.model.request`) pour `/v1/responses`, un rôle effectif qui accorde cette permission, l’accès projet au modèle choisi et la facturation API active. Aucun accès Files, Batch, tools ou admin n’est demandé. LangSearch annonce le plan Search gratuit avec allowance quotidienne, 5 RPS pour nouveaux comptes et limites TPM/TPD; elles s’appliquent aux appels et aux autres clés du compte.

### Résultats de la première recette réelle X8 — 31 décembre 2026

Le catalogue `TEST` ne contenait pas de référentiel de marque ni d’identité fabricant sur sa X8. Pour rendre l’essai possible, le référentiel local a reçu **L-Acoustics**, le domaine `l-acoustics.com` et le code `LA`; la fiche DEMO-001 a reçu le modèle `X8`. Le SKU reste vide. Ces changements et les décisions ci-dessous sont locaux au catalogue de démonstration; aucune clé n’a été lue ou exposée.

| Passage                         | Cache | Requêtes LangSearch/OpenAI | Tokens LangSearch entrée/sortie | Tokens OpenAI entrée/sortie | Résultat                                       |
| ------------------------------- | ----- | -------------------------- | ------------------------------- | --------------------------- | ---------------------------------------------- |
| Révision 2                      | froid | 1 / 1                      | 42 / 1 710                      | 2 497 / 1 643               | 3 sources, 1 propriété ciblée, 14 découvertes  |
| Révision 3 après enregistrement | froid | 1 / 1                      | 52 / 932                        | 1 773 / 1 159               | 3 sources, 2 propriétés ciblées, 7 découvertes |
| Relance identique immédiate     | chaud | 0 / 0                      | 0 / 0                           | 0 / 0                       | « Résultat mis en cache réutilisé »            |

Les deux passages froids ont utilisé `gpt-6.1-terra`. Au tarif standard relevé, l’estimation avant remise de cache est d’environ **0,010712 USD** pour le premier et **0,007568 USD** pour le second, soit **0,018280 USD** au total; LangSearch Search est affiché gratuit sur le plan courant. Ces montants ne sont pas les débits exacts : l’application n’enregistre pas `cached_tokens` et le tableau de bord projet n’a pas été consulté. Le temps par passage n’est pas instrumenté; l’observation UI a seulement borné chaque attente à environ 10–20 secondes. Le cache a été vérifié en relançant la même demande à révision et cibles inchangées; l’interface a indiqué la réutilisation et aucun troisième appel n’a été enregistré.

LangSearch a renvoyé la page X8 officielle, une page générale X Series et un communiqué sur une autre gamme Xi. Les propositions extraites citaient toutes le résultat X8 et la validation locale a accepté la sortie JSON structurée. La correspondance annoncée est **exacte au niveau modèle X8**; le SKU n’étant pas fourni par la fiche ni relevé dans la source, une variante commerciale précise n’est pas établie. La page fabricant publie plusieurs finitions sans identifier laquelle concerne DEMO-001.

Le premier passage a proposé l’impédance 8 Ω et 14 découvertes. L’impédance a été acceptée. La bande passante a été créée comme propriété texte « Bande passante utilisable (-10 dB) »; l’extracteur avait ajouté un suffixe `Hz, kHz` redondant, corrigé avec motif avant l’enregistrement. La découverte de poids net (12 kg fabricant contre 15 kg déjà inscrits) a été différée; le champ existant n’a pas été écrasé. Le SPL 129 dB a été différé, car l’extrait proposé omettait la note fabricant donnant les conditions de mesure, bien que la page lie cette valeur à une note. La finition a été différée parce que la source énumère plusieurs choix. Dix autres découvertes du premier passage restent sans décision. La session et les décisions acceptées, créées et différées ont persisté; l’intégrité SQLite reste `ok`.

Les unités accolées à une propriété composite restent à examiner : le résultat bande passante contenait deux fois les unités, les dimensions conservaient correctement mm et pouces, et des valeurs textuelles mixtes (transducteurs, rigging) recevaient aussi un champ d’unité trop large. Les valeurs littérales des découvertes correspondent à la page X8; aucune valeur inventée n’a été observée. Le second passage à deux cibles n’a proposé que 7 découvertes, contre 14 au premier; les propositions restantes n’ont pas été appliquées. Cette variation et l’identité de variante incomplète doivent rester visibles dans le bilan de recette.

**Suite de recette :** les essais X8, DM3 et LA12X, leurs relances chaudes et les validations documentées ci-dessous sont acquis. Les valeurs non examinées restent des propositions, jamais des données acceptées. La qualification multiplateforme demeure en 0.10.0 et l’enrichissement par lot en V2.

### Consolidation 0.9.0

Le pipeline conserve désormais les mesures rapportées par les API : tokens LangSearch entrée/sortie, tokens OpenAI entrée/sortie, entrée mise en cache et tokens de raisonnement lorsqu’ils sont présents, ainsi que l’identifiant de modèle effectif renvoyé par Responses. L’écran affiche les nombres d’appels (0/0 lors d’un cache Gear42), les durées mesurées pour la recherche, l’extraction et le traitement complet, et l’état du cache. Les anciennes sessions sans ces champs restent lisibles. Le coût estimé reste indisponible tant qu’un tarif courant et adapté au compte/service tier n’est pas fourni; le montant facturé exact n’est jamais déduit par Gear42 et doit être vérifié dans les tableaux de bord fournisseurs. Aucune tarification changeante n’est codée en dur.

La sélection locale des sources classe d’abord les résultats qui nomment le modèle recherché, puis favorise les intitulés de fiche produit, fiche technique, spécifications ou manuel et les textes comportant des termes de caractéristiques. Les résultats sans mention du modèle sont retirés; une documentation commune reste admissible quand son texte nomme explicitement le modèle. La recette X8 a fourni 3 résultats : la page X8, la page générale X Series et un communiqué Xi. Les propositions citant la page X8 étaient recevables; le communiqué Xi n’apportait pas de preuve utile. Après sélection, au plus trois sources classées sont envoyées à l’extraction. Cette heuristique réduit le bruit sans prouver que chaque passage du document commun s’applique à la variante.

Le prompt d’extraction demande maintenant de garder conditions de mesure, tolérances, unités, variantes, restrictions et notes techniques dans les extraits justificatifs, et de ne pas répéter des propriétés existantes sous d’autres libellés. Les unités identiques déjà présentes dans une valeur texte ne sont pas ajoutées une seconde fois lors de la conversion d’une découverte en propriété texte. Cela reste une aide à la présentation : le contrôle humain des dimensions hétérogènes, notes de bas de page et aliases de propriétés demeure requis. Le cas SPL de X8 reste différé tant que la condition (pic à 1 m en champ libre, bruit rose CF4, preset X8) ne figure pas dans le justificatif retenu.

Les 14 puis 7 découvertes ne constituent pas une mesure de régression isolée. Le premier passage concernait la révision 2 et une cible; la sauvegarde des décisions a avancé la fiche à la révision 3. Le second portait sur deux cibles, bande passante et impédance. La clé de cache inclut révision et cibles, donc une nouvelle recherche et une nouvelle extraction étaient attendues. Chaque passage froid a rapporté trois résultats; leur contenu a été reclassé et le contexte transmis a pu différer. Le cache immédiat sur la révision/cibles identiques a évité les deux appels. La sortie structurée peut aussi varier entre générations OpenAI. Il ne faut donc pas égaliser artificiellement le nombre : comparer pertinence, preuves, identité, doublons et décisions traçables.

L’application expose maintenant les comptes et durées nécessaires au journal de recette. Les sessions anciennes ne conservent pas rétroactivement les durées ni les détails de cache tokens; les deux passages X8 précédents n’ont donc pas de durée instrumentée exacte. Les coûts précédemment calculés dans ce document sont des estimations historiques faites avec une grille alors consultée, pas des montants facturés. Pour la suite, relever l’usage réel dans les tableaux de bord fournisseur et inscrire estimation et facturation dans deux colonnes distinctes.

### Dernières recettes réelles complémentaires — 31 décembre 2026

Les marques/fiches LA12X et Yamaha DM3 ont été ajoutées uniquement au catalogue TEST. La marque L-Acoustics existait déjà. Yamaha a été ajoutée avec le domaine officiel `yamaha.com`. Le SKU/la référence et le modèle ont été saisis explicitement; les décisions et valeurs de DEMO-001 X8 n’ont pas été modifiées.

**Yamaha DM3 — cache froid :** 1 appel LangSearch, 1 appel OpenAI, modèle effectif `gpt-6.1-terra`; LangSearch 46 tokens d’entrée/1 078 de sortie. OpenAI 1 793 tokens d’entrée, 0 cached, 1 268 de sortie dont 356 de raisonnement, durées 1 906 ms recherche, 15 680 ms extraction et 17 586 ms total. Les tokens de raisonnement font partie des tokens sortants et ne sont pas ajoutés une seconde fois au calcul. Au tarif standard OpenAI consulté le 31 décembre 2026 (1 USD/M input, 5 USD/M output), l’estimation est `(1 793 + 5 × 1 268) / 1 000 000 = 0,008133 USD`; ce n’est pas le montant facturé. Le fournisseur ne renvoie pas une facturation exacte par session et Gear42 n’a pas de grille dynamique configurée.

LangSearch a renvoyé trois sources Yamaha officielles : les [General Specifications du manuel DM3 Series](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/7424474891.html), une fiche [DM3 Standard](https://data.yamaha.com/download/files/2366048/) et les [spécifications Yamaha USA du DM3 Series](https://usa.yamaha.com/business/audio/products/mixers/dm3/specs.html). Les trois sont pertinentes à l’analyse des variantes; la fiche DM3 Standard ne s’applique pas au DM3. Le résultat OpenAI a correctement relevé la distinction `Dante I/O (DM3 only)`. Il a aussi signalé que la source 1 identifie DM3 Standard; l’identité a donc été présentée ambiguë, puis confirmée manuellement après vérification des pages Yamaha et de l’article DM3. L’impédance est restée absente/ambiguë, car les valeurs de la source Standard ne pouvaient pas être attribuées au DM3. Huit découvertes supplémentaires concordent avec la source officielle General Specifications : canaux d’entrée, bus, Analog IN/OUT, Dante I/O DM3 only, Ethernet, USB to Host et USB to Device. Aucune valeur extraite ne prétend à une condition de mesure; les notes de distorsion et de diaphonie de la source ne figuraient pas parmi les huit valeurs proposées.

**Portée du contrôle des variantes :** un seul article TEST `DM3`, SKU `DM3`, a eu un enrichissement froid et une relance cache chaud. Le DM3 Standard a été contrôlé par comparaison documentaire et écarté comme preuve des caractéristiques propres au DM3; il n’a pas eu sa propre fiche TEST ni son propre appel API. Le résultat acquis confirme le traitement de la distinction Dante sur la fiche DM3 et le maintien de l’impédance en ambiguïté. Une recette séparée de la fiche `DM3 Standard` reste à faire si l’objectif exige de vérifier les décisions de bout en bout pour chaque SKU. Aucun appel n’est à répéter pour les données DM3 déjà exploitables.

La relance identique a renvoyé « cache Gear42 réutilisé », 0 appel, 0 ms pour les durées de fournisseurs. Sur les découvertes, « Canaux d’entrée » a été créé et accepté; « Bus de mixage » a été créé avec une traduction corrigée et motivée; USB to Host a été refusé comme hors du périmètre de cette validation; USB to Device a été différé. La décision impédance a aussi été différée. Ces décisions ont persisté à la révision 3. Le journal de décision représente les deux propriétés texte corrigées comme action `create` avec valeur corrigée et motif, car la propriété est créée dans le même choix; les actions `reject` et `defer` sont distinctes. Les autres découvertes n’ont pas été appliquées.

**L-Acoustics LA12X — recette finale réussie :** la [fiche produit officielle](https://www.l-acoustics.com/products/la12x/) et le [Documentation Center officiel](https://www.l-acoustics.com/result-documentation-center/?choice=LA12X) exposent une fiche dédiée, Product Spec Sheet, Owner’s Manual et Amplification Reference. Le passage froid autorisé a utilisé `gpt-6.1-terra`, une recherche LangSearch et une extraction OpenAI. Il a duré 29,549 s (recherche 2,232 ms, extraction 27,316 ms), avec 1,901 tokens OpenAI entrants, 0 indiqués en cache, 2,317 sortants dont 356 de raisonnement. La réponse a indiqué 20 propositions (1 cible Impédance, absente à juste titre, et 19 découvertes). Les réponses fournisseur ne donnent pas de coût facturé. À titre d’estimation au tarif standard consulté, `1,901 × 1 USD/M + 2,317 × 5 USD/M` donne environ **0,013486 USD**; cette estimation n’inclut pas d’éventuels ajustements contractuels et ne constitue pas une facture. La requête froide est restée dans l’autorisation de 0,10 USD estimé.

La correspondance a été marquée ambiguë parce que la page nomme `LA12X` sans SKU distinct; une confirmation humaine fondée sur le modèle et le domaine officiel a été requise. Une relance identique a affiché `Cache Gear42 réutilisé · 0 appel fournisseur`, avec les métriques du résultat conservées et 0 ms pour les étapes rejouées.

Les mesures techniques principales extraites concordent avec les documents L-Acoustics : 4 × 3 300 W à 2,7 Ω, 4 × 2 600 W à 4 Ω et 4 × 1 400 W à 8 Ω, explicitement sous la condition « tous canaux chargés »; alimentation 100–240 V ±10 %, 50–60 Hz; DSP double SHARC 32 bits flottants, 96 kHz; latences 3,84 ms et 0,84 ms selon le mode; fonctionnement 0 à +50 °C; masse 14,5 kg / 32 lb; IP20. Les unités apparaissaient parfois aussi dans la colonne unité, créant une redondance d’affichage pour tension/fréquence, température, poids, bits et kHz. Cette anomalie d’extraction n’a pas été enregistrée comme valeur acceptée. La source publique suffit à vérifier les puissances, impédances/charges, conditions et valeurs ci-dessus; les 19 découvertes restent des candidates. Aucun SPL incomplet ou valeur inventée n’a été retenu.

Décisions persistées en révision 3 du catalogue TEST : propriété texte « Puissance de sortie (tous canaux chargés) » créée avec ponctuation/unités normalisées et correction motivée; « Classe d’amplification » créée et `Class D` acceptée; « Power supply model » refusée car non retenue dans le référentiel de fiche; « Weight » différée afin de vérifier son association à la propriété logistique existante. Le journal contient l’URL, l’extrait, le modèle, la correspondance confirmée et chaque décision. La propriété Impédance n’a pas reçu les charges de puissance comme valeur autonome. Réouverture de la fiche après enregistrement confirme la persistance.

**Diagnostic technique du timeout (analyse du code et du journal local) :** Gear42 crée `AbortSignal.timeout(30_000)` dans le processus principal et combine ce signal avec l’annulation utilisateur. Le même signal est transmis d’abord au `fetch` LangSearch (`POST /v1/web-search`), puis au `fetch` OpenAI (`POST /v1/responses`). Le journal `DOMException [TimeoutError]: The operation was aborted due to timeout` établit que le délai applicatif a expiré; il ne permet pas de savoir quel `fetch` était actif. Aucun identifiant de requête fournisseur ni réponse partielle n’a été conservé. LangSearch et OpenAI peuvent avoir reçu la requête et poursuivre leur traitement après la fermeture côté client; la facturation ne peut pas être déduite de l’erreur locale. Les tableaux de bord d’usage peuvent fournir un rapprochement agrégé par projet/période, mais sans identifiant de réponse, modèle/tokens de réponse ou session persistée, la requête individuelle ne peut pas être rattachée de façon certaine. Le volume prévu était au plus trois résultats LangSearch de 2 500 caractères chacun; la charge OpenAI était ensuite plafonnée localement à 32 000 caractères sérialisés et la sortie API à 6 000 tokens. Ces plafonds ne disent pas quelle charge a effectivement été transmise avant le timeout.

Le défaut de fiabilité identifié est l’absence de distinction diagnostique entre timeout LangSearch et timeout OpenAI. Le journal du processus principal identifie maintenant l’étape et signale que complétion fournisseur et usage restent inconnus; les erreurs d’annulation utilisateur conservent leur traitement distinct. L’interface garde son message générique. Aucun identifiant de requête, contenu de clé ou secret n’est journalisé. Les délais applicatifs sont maintenant distincts : 60 secondes pour LangSearch, puis 90 secondes pour OpenAI. Un test simulé vérifie les diagnostics fournisseur, les délais affichés et le cas d’annulation. Cela ne change ni les paramètres de sécurité, ni les limites fournisseurs, ni le modèle de données.

**Référentiel TEST :** le dictionnaire actif de la famille Sonorisation expose `Impédance`, qui n’est pas un substitut aux propriétés d’un amplificateur. Le pipeline a néanmoins la capacité existante de proposer des caractéristiques documentées absentes sous forme de découvertes, que l’utilisateur peut apparier à une propriété existante ou créer en texte. Aucune nouvelle propriété de dictionnaire n’est nécessaire pour éprouver ce mécanisme et aucune a été ajoutée lors de ce diagnostic. Cela ne constitue pas un défaut logiciel.

Le budget supplémentaire autorisé pour le dernier essai était de 0,10 USD estimé, et l’unique nouvel appel froid a réussi. Le coût indicatif calculé à partir des tokens retournés est d’environ 0,013486 USD au tarif standard consulté; il n’est pas facturé/réconcilié au centime par Gear42. La consommation individuelle de la précédente tentative expirée reste inconnue. Le code ne fournit pas de plafond d’entrée en tokens et les 32 000 caractères constituent une limite de taille, pas une borne fiable de tokens. Aucun nouvel appel froid n’a été lancé au-delà de l’autorisation. La relance chaude a coûté 0 appel fournisseur.

**Comparaison X8 :** les deux passages froids X8 antérieurs ont 14 découvertes (révision 2, une cible) et 7 (révision 3, deux cibles), plus une relance chaude. DM3 a exposé 8 découvertes avec une cible et la distinction Dante propre au modèle. LA12X présente 19 découvertes avec Impédance ciblée et un résultat total de 20 propositions. Ces nombres ne sont pas directement comparables : révision, propriétés déjà renseignées/ciblées, corpus retourné et génération OpenAI diffèrent. La pertinence, la preuve et la traçabilité priment sur un compte identique.

**Paramètres et incertitude de la première tentative :** l’appel antérieur avait un timeout partagé de 30 s; le journal ne permet pas de trancher entre la recherche LangSearch et l’extraction OpenAI. Il n’existe pas de session, d’identifiant de réponse fournisseur ou de tokens associés à cet échec. La recette finale ci-dessus a utilisé les délais corrigés (60 s recherche, 90 s extraction), une seule demande froide et un replay chaud. L’API peut poursuivre un traitement après l’abandon HTTP côté client; l’utilisation facturée de la première tentative n’est donc pas présumée nulle. Le rapprochement global du projet fourni par l’utilisateur ne permet pas d’isoler cette tentative.

**Diagnostic et correction du démarrage Electron :** l’écran d’accueil Electron est celui de `default_app.asar` quand l’exécutable Electron est lancé sans le chemin du projet. `package.json` indique `main=dist/desktop/main.js`, mais `ELECTRON_OVERRIDE_DIST_PATH` ne fait que sélectionner la distribution Electron; il ne choisit pas l’application à ouvrir. Le lancement Gear42 transmet maintenant explicitement le chemin absolu du dépôt à `electron/cli.js`, compile d’abord le processus principal et utilise une copie Electron macOS de la version locale persistée dans `~/Library/Application Support/Gear42/DevelopmentRuntime/electron-<version>`. La copie est construite depuis la dépendance locale, ses liens internes restent relatifs et aucun attribut de sécurité système n’est retiré. Le chemin temporaire `/private/tmp/gear42-electron-app` n’est plus une dépendance de `npm start`; il peut disparaître sans empêcher le lancement standard. La copie de développement est régénérable à chaque version d’Electron. Le catalogue TEST a été rouvert après lancement et contient X8, DM3, LA12X; les clés sont toujours déclarées configurées et le modèle gpt-6.1-terra demeure sélectionné. Les tests de non-régression des onze parcours sont consignés dans le bilan final.

**Bilan recettes et limites :** X8 conserve ses 14 puis 7 découvertes selon révision, cibles et résultat de recherche; DM3 a conservé la séparation Dante entre DM3 et DM3 Standard. Pour LA12X, la première tentative de timeout a une consommation et une facturation individuelles inconnues; le rapprochement agrégé fourni par l’utilisateur (0,05 USD global avant la dernière tentative, 10 requêtes / 22 077 tokens / cache 40,6 %) ne permet pas de lui attribuer un montant. Le nouvel appel froid a réussi et la relance chaude n’a sollicité aucun fournisseur. La tarification estimative du nouvel appel n’est pas une donnée facturée exacte. Les limites acceptables 0.9.0 sont l’absence d’identification SKU sur certaines sources, l’instrumentation de coût facturé uniquement au tableau de bord du fournisseur et le doublon d’unités sur certaines propositions. L’amélioration future de normalisation d’unités et les tests comparatifs de variante supplémentaire restent hors périmètre si cela requiert une fonctionnalité nouvelle. Aucun lot V2 ni travail 0.10.0 n’a été commencé.

## Risques et limites

- LangSearch filtre sur domaine mais ne garantit ni propriété éditoriale ni exactitude fabricant; l’association marque/domaine et le contrôle de variante restent humains.
- Texte récupéré potentiellement tronqué, incomplet, obsolète ou injecté. Une source officielle peut elle-même concerner une mauvaise révision.
- OpenAI peut omettre, mal interpréter ou mal normaliser une mesure malgré le schema strict. Schema-validité n’est pas exactitude documentaire.
- Coût et quotas évoluent; LangSearch peut modifier/quitter l’accès gratuit. Limiter par défaut et ne pas promettre un budget fournisseur.
- Les deux services reçoivent requêtes et contenus d’article; leur politique et conservation doivent être acceptées en connaissance de cause.
- `safeStorage` dépend du trousseau système/du backend OS. La récupération du secret après migration d’OS/profil doit être documentée; aucune clé en clair persistée en repli.
- URLs fabricant publiques peuvent changer ou disparaître. Conserver hash/extrait/date n’équivaut pas à archiver le document entier, ce qui serait soumis aux droits et conditions.
- Schema JSON dynamique avec listes/options trop nombreuses peut buter contre les limites du provider; l’extraction doit rester candidate et la validation métier locale.
- La qualification multiplateforme reste un chantier séparé, avec particularités de stockage sécurisé macOS/Windows/Linux.

## Décisions acquises

1. **Ordre/version :** enrichissement en 0.9.0 ; qualification multiplateforme en 0.10.0.
2. **Domaine fabricant :** l’utilisateur associe un domaine à chaque marque ; ce domaine est la portée de recherche par défaut.
3. **Portée v1 :** enrichissement individuel d’une fiche article. Les traitements par lot sont reportés en V2.
4. **Persistance des preuves :** URL, titre, extrait, date de consultation et empreinte du contenu sont conservés ; aucun document complet n’est archivé. Les preuves restent internes et hors PDF public.
5. **Stockage secrets :** `safeStorage` asynchrone ; configuration bloquée sans chiffrement système, y compris si Linux sélectionne `basic_text`.
6. **Modèle initial :** GPT-6.1 Terra par défaut, choix de modèle configurable et plafond de tokens ; tests de qualité par fixtures sans appel API.
7. **Statut après acceptation :** une valeur acceptée reste non vérifiée jusqu’à une décision distincte de vérification.

## Garde-fous de réalisation

- Les fournisseurs externes sont testés uniquement avec fixtures simulées ; aucun test ne possède de clé ni n’ouvre le réseau.
- Le service réel ne peut être activé sans configuration explicite de ses clés et de domaines fabricant approuvés.
- Aucun document fabricant complet, secret ou donnée d’usage sensible n’est écrit dans le dépôt, les journaux, exports ou PDF.
- Toute migration demeure additive et préserve les données existantes. Aucun commit, tag ou publication n’est créé sans demande.
