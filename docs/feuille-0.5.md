# Gear42 0.5.0 — Échanges complets et imports supervisés

**Périmètre révisé selon l’arbitrage utilisateur :** CSV UTF-8 et XLSX seulement. Le format binaire historique XLS est exclu. Étendre l’échange article simple de la 0.4 sans perdre les identités, occurrences, traductions, unités, preuves ou droits des médias.

## État d’avancement

- La dépendance `@office-kit/xlsx` est isolée dans un worker avec limites configurées de taille, décompression, feuilles, lignes, colonnes, cellules et durée. Le lecteur refuse les cellules formule, les classeurs XLS binaires, les archives chiffrées, les macros VBA et les conteneurs ZIP mal formés.
- L’export et l’aperçu XLSX du profil simple `Gear42` sont reliés aux dialogues natifs, sans exposer de chemin au rendu. Les tests couvrent les zéros initiaux, 0/faux, texte formule, une fixture OOXML indépendante et le refus d’un fichier XLS renommé `.xlsx`.
- Le profil complet `gear42.complete/1` échange cinq tables en XLSX ou CSV coordonné. La recette couvre plages et tolérances, réponses multiples et composées, traduction, `false`, zéro, provenance d’image sans octets, cellule verrouillée, relecture par `unzip`, aperçus sans changement, modification et conflit protégé. Le CSV utilise le même validateur et la même transaction.
- Les profils fournisseur v1 persistent dans le stockage local de l’application, isolés par catalogue. Ils enregistrent séparateur, alias d’en-têtes, champs d’identité et cibles UUID ; les tests relancent Electron avec le même profil, puis rouvrent et réutilisent le profil. La revue par champ accepte, corrige, refuse ou diffère ; l’historique garde la décision et les valeurs techniques gardent la source, la ligne et le profil comme preuve, sans devenir vérifiées.
- Validations effectuées : `npm test` (108/108), compilation de production, parcours Electron principaux, PDF, produit, échanges CSV/XLSX et profils fournisseur ; `npm audit` ne rapporte aucune vulnérabilité. Les parcours d’interface ont été exécutés sur macOS arm64.
- Le paquet est numéroté 0.5.0. Le jalon est validé localement ; aucun commit, tag ni publication n’a été créé. Limite restante : les parcours Electron n’ont pas été testés sur Windows/Linux ni d’autres architectures.
- Electron et PDF.js ont été mis à niveau vers des versions corrigées ; `npm audit` rapporte zéro vulnérabilité. Le parcours UI général a repéré et corrigé le libellé À propos resté en 0.3.0.

## Principes de reprise

- Garder le CSV 0.4 lisible et réimportable. Préserver ses en-têtes, son rapprochement et l’apostrophe de protection. Toute extension a une version de profil explicite.
- S’appuyer sur les UUID catalogue des propriétés, rôles, options, unités et images. Les noms français et anglais restent des libellés, jamais des clés.
- L’aperçu reste sans effet de bord. Les verrous, la révision de départ, les cellules vides et les preuves conservent les règles de la 0.4. L’import complet rattache les révisions au journal de lot existant.
- Un export est un échange, pas une sauvegarde. Les fichiers importés restent non fiables ; aucune macro, formule, lien actif ou ressource externe n’est exécuté.
- Ne pas recopier automatiquement les fichiers image référencés. Présenter la référence et son empreinte éventuelle, puis laisser l’utilisateur résoudre ou ignorer une ressource absente.
- Mettre à jour Electron et PDF.js vers les versions corrigées avant de livrer le lecteur de fichiers non fiables ; conserver le test complet de compatibilité comme critère de cette mise à jour.

## Étapes validées localement

### 1. Contrat des formats et inventaire des données

- Définir un format simple, une ligne par article, et un format complet à tables liées. Utiliser plusieurs feuilles dans XLSX et un ensemble CSV coordonné avec manifeste versionné.
- Décrire les articles, propriétés et leurs cellules ordonnées, rôles composés, traductions, unités, références d’images et métadonnées d’origine. Exclure les notes privées, octets des images et preuves confidentielles.
- Définir les limites par format, la détection du format par signature/contenu, les colonnes obligatoires, les règles de valeur vide et les migrations des profils.
- **Validation :** exemples documentés de fiche simple, plage, tolérance, valeur multiple, composé, traduction, zéro/faux, unité, image référencée et valeur protégée ; aucun changement de schéma sans justification.
- **Tests :** tests de contrat et de stabilité sur les échanges CSV 0.4, les nouvelles clés UUID et les champs absents.

**Validation effectuée :** contrat maintenu en `gear42.complete/1` ; versions de cellules, occurrences et références conservées par UUID, champs vides non destructifs.

#### Contrat XLSX complet `gear42.complete/1`

- `Manifest` porte le profil, l’UUID du catalogue et les limites d’inclusion. `Articles` utilise une ligne par UUID d’article et conserve code, référence, révision et identification publique.
- `Answers` utilise une ligne par cellule, identifiée par UUID d’article, propriété, réponse et cellule ; `cell_json` conserve rôle, ordre, texte, traduction, unité, bornes, tolérances et indicateurs. Les cellules sans valeur ont une ligne de réponse explicite.
- `Presentation` conserve les résumés et descriptions FR/EN structurées ainsi que les usages publics. `Images` transporte seulement l’UUID, l’empreinte SHA-256, la source, le crédit et les droits ; aucune image binaire n’est incluse.
- Les preuves et notes privées sont exclues. Une valeur absente ou vide dans un import ne supprime rien ; une modification d’une cellule protégée est un conflit. Tout changement importé perd son statut de vérification jusqu’à une revue humaine.
- Chaque fichier CSV coordonné reprend les mêmes tables et UUID ; `Manifest.csv` fournit le profil et lie les tables par `article_id`. Le nom de fichier ne constitue jamais une identité.

### 2. Versions corrigées et adaptateurs de fichiers isolés

- Garder dialogues et accès aux octets dans le processus principal ; passer au service des octets bornés et d’un format détecté. Le rendu React ne lit ni chemins ni fichiers.
- Employer un lecteur/écrivain XLSX npm derrière un adaptateur isolé. Borner la taille décompressée, le nombre de feuilles, lignes, colonnes, cellules et le temps de lecture.
- Mettre à niveau Electron/PDF.js hors des plages vulnérables relevées par `npm audit`, sans désactiver de contrôles ; rejouer tous les parcours PDF et Electron.
- Détecter XLSX comme conteneur ZIP/OOXML attendu. Refuser le XLS binaire, les extensions ou contenus incohérents, les fichiers chiffrés, macros et formats non prévus.
- **Validation :** la lecture malformée ou surdimensionnée échoue sans bloquer l’interface, accéder à un chemin arbitraire ni créer un fichier partiel.
- **Tests :** `npm audit`, parcours PDF/supplier, signature, extension erronée, conteneur incomplet, fichier chiffré, limites ZIP et appels de dialogue natif temporaires.

**Validation effectuée :** audit à zéro vulnérabilité ; extraction PDF/fournisseur, worker XLSX et scénarios Electron exécutés.

### 3. Export simple et complet

- Garder l’export simple 0.4 et proposer le même profil en XLSX, avec codes, SKU, identifiants et valeurs numériques écrits dans des types de cellule adaptés.
- Exporter le format complet XLSX dans des feuilles liées ; exporter l’équivalent dans un dossier/ensemble CSV coordonné avec manifeste et identifiants stables.
- Détecter et refuser le XLS binaire avec une explication indiquant que seuls XLSX et CSV sont acceptés.
- Neutraliser les formules textuelles, expliciter les valeurs non représentables et préserver les zéros initiaux. Aucune macro ou formule importée n’est conservée comme exécutable.
- **Validation :** export puis réimport sans perte des valeurs prises en charge.
- **Tests :** réouverture par un second lecteur, aller-retour CSV et XLSX, chaînes formule, zéros, caractères accentués, grandes cellules, plusieurs feuilles et refus XLS.

**Validation effectuée :** aller-retour CSV/XLSX complet ; fichier XLSX réel relu au niveau ZIP/OOXML par `unzip`, avec vérification des feuilles et d’une cellule de plage sérialisée.

### 4. Prévisualisation et import du format complet

- Rapprocher les articles par UUID connu dans le catalogue, puis codes courant/historique et clés marque-SKU ; signaler toute ambiguïté.
- Rapprocher les valeurs par UUID propriété, rôle, occurrence et cellule. Préserver ordre, formes, traductions et unités compatibles. Les clés inconnues sont rejetées ou proposées explicitement, jamais assimilées par nom seul.
- Afficher créations, modifications, identiques, doublons, conflits, champs absents, valeurs protégées et références d’images non résolues. Une valeur vide conserve l’existant ; effacer demande une action distincte.
- Recontrôler le jeton catalogue, les révisions et les preuves avant d’écrire. Le lot entier est transactionnel ; un conflit sélectionné comme rejet n’annule pas les autres lignes confirmées, mais une erreur de persistance restaure tout le lot.
- **Validation :** pas d’effacement implicite, pas d’écrasement silencieux d’une cellule verrouillée, journal de lot exploitable et retour arrière complet.
- **Tests :** conflits croisés, révision concurrente, import partiel confirmé, échec milieu de lot, reprise après redémarrage, références image sans copie et aller-retour des réponses complexes.

**Validation effectuée :** verrou, révision, changements partiels, rollback du lot CSV, image référencée sans octets et aller-retour d’une cellule composée/plage/multiple.

### 5. Profils fournisseurs et enrichissement en lot supervisé

- Définir un profil local versionné avec séparateurs, en-têtes/alias, clés d’identité, colonnes de propriétés et unités. Garder les profils dans le catalogue ou les fichiers de l’utilisateur, jamais dans un service distant.
- Mapper les colonnes candidates aux propriétés UUID et prévisualiser l’identité, les conversions et les preuves par valeur. Garder l’extrait, le numéro de ligne, la source, la méthode et la confiance.
- Le niveau assisté demeure le défaut : l’utilisateur décide valeur par valeur. Tout traitement plus automatique requiert un choix explicite, conserve les rejets et respecte les verrous et données de sécurité.
- **Validation :** profil réutilisable après redémarrage ; deux modèles proches ne sont pas fusionnés ; aucune requête réseau ; une valeur acceptée reste à vérifier.
- **Tests :** fichiers fournisseur synthétiques, en-têtes localisés, unités converties, identité ambiguë, divergence, valeur absente, verrou, report, refus et reprise de profil.

**Validation effectuée :** profil v1 par catalogue, séparateur auto/virgule/point-virgule, alias de colonnes, rapprochement code/marque-SKU, correction, refus, report, preuve ligne/source/profil et vérification après redémarrage Electron.

### 6. Interface de revue et confirmations

- Ajouter le choix du format simple/complet, les dialogues d’import/export et la revue des tables liées sans exposer de chemin au rendu.
- Grouper l’aperçu par article et propriété, montrer anciennes/nouvelles valeurs, unités, preuves, sources et conséquences. Offrir « appliquer les choix », « ignorer » et une confirmation distincte d’effacement.
- Présenter clairement XLSX et CSV ; signaler explicitement que le XLS binaire n’est pas accepté.
- **Validation :** navigation clavier, erreurs compréhensibles, annulation sans écriture et confirmation finale des lignes valides.
- **Tests :** parcours Electron sur profils temporaires, dialogues simulés, sélections mixtes, annulation et reprise après fermeture.

**Validation effectuée :** dialogue natif, aperçu avant écriture, décision par champ, confirmation et reprise du profil après redémarrage validés en Electron.

### 7. Recette de livraison

- Rejouer tests métier, migrations, compilation et tous les parcours Electron.
- Faire des aller-retours CSV simples/complets et XLSX avec fixtures fictives écrites et relues par un outil indépendant.
- Contrôler les XLS refusés, les entrées malformées et les limites anti-décompression avant d’accepter un fichier.
- Documenter formats, limites, provenance de la bibliothèque, environnement et éventuelles décisions humaines.
- **Critère de sortie :** aucun format annoncé si son vrai fichier n’a pas été relu et comparé sur une fiche temporaire contenant propriétés complexes, traduction, valeur 0/faux et référence d’image.

**Résultat :** tests métier 108/108, parcours Electron principaux et spécifiques au jalon réussis, audit sans vulnérabilité ; le jalon local 0.5.0 est validé sur macOS arm64. Les autres systèmes restent à tester avant diffusion.

## Dette connue après la 0.4.0

- Le CSV simple n’échange qu’une propriété simple par article et laisse de côté les descriptions, relations, règles locales, propriétés multiples/composées et images.
- Son profil dépend des UUID du catalogue ; il n’existe pas encore de correspondance assistée pour un autre catalogue.
- Les preuves d’enrichissement ne doivent pas devenir « vérifiées » par import : toute nouvelle valeur reste à vérifier et la source doit être affichée avant confirmation.
- La suite de recette 0.4 est limitée à macOS arm64 ; le lecteur XLSX 0.5 devra être vérifié sur des fixtures indépendantes et portables.
- Le moteur retenu est `@office-kit/xlsx`, en version exacte et derrière un adaptateur puisque son API est pré-1.0. Valider sa compilation en Electron/TypeScript, ses deux dépendances d’exécution et ses fixtures indépendantes ; aucune API de la bibliothèque ne traverse jusqu’au rendu.
