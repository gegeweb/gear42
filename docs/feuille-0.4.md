# Gear42 0.4.0 — Du catalogue à la fiche produit PDF

**Priorité validée** — Livrer ensemble l’enrichissement assisté et la fiche individuelle PDF, avec une image principale et des données techniques validées. **Ordre et feuille de route validés** — Prochaine version après la 0.3.0. Les lots ci-dessous sont des incréments de développement d’une même livraison.

## Parcours de référence

Un fournisseur livre une ligne CSV et un descriptif technique. L’utilisateur retrouve l’enceinte par son SKU, sélectionne sa photo, compare les propriétés suggérées aux valeurs actuelles et vérifie leur origine. Il valide la fiche, choisit la langue et enregistre le PDF. Un changement significatif ultérieur impose une nouvelle vérification avant toute nouvelle diffusion publique.

Commencer par ce parcours sur un seul article existant. Dès le premier essai, relier une proposition de valeur à un PDF interne portant la mention « Brouillon ». Compléter ensuite les contrôles et les échanges. Aucun moteur de colisage, service d’IA distant ou gestionnaire de documents n’est requis pour cette première fiche.

## 1. Relier une révision d’article à un premier PDF interne ✅

[Modèle et périmètre](modele-0.4.md) · [Essai sur la X8](../README.md#essayer-le-premier-pdf-interne). Le premier export réutilise le schéma 8.

- Recenser les données du [schéma 8](modele-0.3.md), les preuves et les contrôles existants. Définir les ajouts nécessaires pour l’image, les propositions et les sorties. Documenter la migration avant d’écrire le schéma.
- Préparer dans le service métier un instantané de fiche commun à l’aperçu et au PDF. Inclure identité, marque, modèle, référence, langue, description, KPI, propriétés ordonnées, unités et révision. Conserver les UUID des occurrences. Utiliser les valeurs retenues par le moteur 0.3.
- Sur une référence fictive, proposer une caractéristique issue d’un extrait fourni, l’accepter dans le brouillon puis produire un premier fichier A4 interne. Isoler la génération et le choix de destination dans le processus principal.
- **Recette** — Ouvrir le fichier hors de Gear42, contrôler sa référence, son statut et sa valeur. Refuser toute confusion entre aperçu, brouillon interne et document public.

## 2. Gérer le catalogue et son image principale

[Schéma 9](modele-0.4.md) · [Parcours utilisateur](../README.md#compléter-le-catalogue-et-illustrer-la-fiche) · [Recette Electron](../tests/image-window.cjs)

- Conserver création, duplication, recherche et classement. Ajouter les filtres « Sans image », « À enrichir » et « À vérifier ». Rejoindre une propriété manquante depuis les résultats.
- Sélectionner une image locale par article, en conserver une copie gérée dans le catalogue et produire une vignette. Montrer la photo dans la liste, la fiche et le PDF. Préserver le ratio et l’orientation. Conserver source, crédit, droit de diffusion et empreinte. Prévoir remplacement, retrait, annulation et restauration.
- Distinguer image absente, indisponible et interdite de publication. Proposer un modèle sans illustration si la photo est facultative. Bloquer un modèle qui l’exige lorsqu’aucune image autorisée n’est disponible. Ne jamais substituer une image de démonstration.
- **Recette** — Déplacer le fichier source après enregistrement, rouvrir le catalogue et contrôler la vignette et le PDF. Vérifier l’isolation entre catalogues, la sauvegarde et l’absence de photo non autorisée dans la sortie publique.

## 3. Rechercher et enrichir les propriétés techniques

[Parcours et limites](../README.md#comparer-des-mesures-fournisseur) · [Décisions par révision](modele-0.4.md) · [Recette Electron](../tests/pdf-window.cjs)

- Partir de la marque, du modèle, du SKU et des propriétés attendues. Rechercher dans les données locales et les sources sélectionnées par l’utilisateur. Accepter au minimum un extrait fournisseur collé ou une ligne de fichier. Proposer aussi la lecture du texte d’un PDF fournisseur choisi ponctuellement, sans constituer une bibliothèque.
- Repérer libellés, synonymes, valeurs et unités. Rapprocher les candidats du dictionnaire, convertir les unités compatibles et préserver l’expression originale. Ne pas confondre deux modèles voisins, deux modes ou deux connecteurs. Une donnée absente reste inconnue.
- Présenter côte à côte valeur actuelle, proposition, source, date, extrait, page ou ligne, méthode et confiance. Accepter, corriger, refuser ou différer par valeur. Signaler divergences et verrous. Conserver la décision et sa preuve même sans archiver le document complet.
- L’assistance locale doit fonctionner hors ligne. OCR et IA sont des aides optionnelles. Aucun envoi distant automatique. Une proposition acceptée ne vaut pas validation humaine de la fiche.
- **Recette** — Reconnaître 0,008 kΩ comme équivalent à 8 Ω. Pour deux annonces de 126 et 129 dB SPL, afficher les deux preuves et demander un arbitrage. Vérifier qu’une valeur verrouillée et une donnée de sécurité ne sont jamais approuvées automatiquement.

## 4. Valider et produire la fiche individuelle

[Parcours de publication](../README.md#publier-une-fiche-produit-pdf) · [Schéma 10](modele-0.4.md) · [Recette Electron](../tests/product-window.cjs)

- Réutiliser les [règles de publication](conception.md#ressources-enrichissement-et-publication). Afficher les blocages avec un accès à la correction. Distinguer complétude, vérification des valeurs et validation explicite de la fiche. Recontrôler la révision, le statut, les droits et les champs au moment de générer.
- Fournir un modèle A4 avec identité, image, texte, caractéristiques et tableau technique. Prévoir une vue synthétique et une vue détaillée à partir du même modèle. Gérer tableaux multipages, titres répétés, sauts de page, pagination et crédits. La charte du document reste indépendante du thème de l’application.
- Autoriser une sortie publique uniquement pour un article validé et non archivé. Respecter les modes linguistiques standard avec repli confirmé et strict. Omettre les blocs facultatifs absents. Préserver zéro et faux. Exclure notes internes, justificatifs privés et chemins locaux.
- Consigner article, révision, langue, modèle, date et résultat de génération. Annulation ou échec d’écriture ne doivent ni altérer la fiche ni laisser un PDF incomplet.
- **Recette** — Comparer la fiche et le PDF FR/EN, texte et rendu visuel compris. Modifier une donnée depuis une autre fenêtre entre aperçu et génération. Refuser la publication périmée. Vérifier le retour à « À vérifier » et la nouvelle validation.

## 5. Alimenter et réexporter rapidement la base article

**Étape validée** — Export et modèle fictif UTF-8, choix de fichier dans le processus principal, prévisualisation des actions, contrôles, import et journalisation par identifiant de lot. Les profils sont limités à une ligne par article et aux propriétés simples identifiées par UUID, y compris leur libellé anglais lorsqu’il existe. Les cellules vides conservent les valeurs. Les lots sont appliqués dans une transaction SQLite commune ; une erreur annule créations et modifications du lot. Aucune migration n’est nécessaire.

- [x] Profil CSV UTF-8 avec virgule ou point-virgule, guillemets, champs multilignes et BOM. Préserver les codes et SKU comme texte, les nombres et unités de référence. Fournir un modèle avec article fictif clairement signalé.
- [x] Prévisualiser créations, modifications, valeurs identiques, doublons, conflits, valeurs verrouillées et colonnes non représentées. Rapprocher par code courant ou historique, puis par marque et SKU exacts. Les champs non mappés restent inchangés.
- [x] Contrôler les révisions avant écriture. Identifier les révisions produites par un UUID de lot et annuler atomiquement le lot en cas d’erreur. Avertir des limites du CSV, notamment les images, descriptions, relations, règles locales et propriétés répétées ou composées. Les [échanges complets CSV et Excel](../ROADMAP.md) suivent dans le jalon suivant.
- [x] Recette métier et Electron dans [tests/csv.cjs](../tests/csv.cjs) et [tests/csv-window.cjs](../tests/csv-window.cjs) : création et modification, zéros initiaux, décimales, cellules vides, verrou, lot périmé, échec en milieu de lot et annulation totale.

## 6. Recette de livraison ✅

Sur macOS arm64, Node 24.24.0, npm 11.6.2 et Electron 41.10.7, `npm test` réussit avec 104 tests métier, sans échec ni test ignoré. `npm run build` réussit. Les huit parcours Electron temporaires passent : fenêtre générale, articles et dictionnaire, recherche, Technique, enrichissement et PDF interne, image et PDF, fiche produit publique et CSV.

- [x] Base neuve : les parcours Electron créent leurs catalogues fictifs, rouvrent les fiches après redémarrage et couvrent les preuves, l’image locale et les PDF. Les tests de migration ouvrent les schémas 1 à 9 vers le schéma 10, contrôlent les sauvegardes, médias, clés étrangères et réouverture.
- [x] Hors ligne et données limites : l’assistance testée utilise des extraits locaux et des fichiers choisis ; le code de l’application n’émet pas de requête réseau. Les recettes couvrent l’absence et l’interdiction d’image, les preuves contradictoires, les propriétés requises ou manquantes, les traductions strictes et avec repli, l’archivage, les valeurs verrouillées et la révision concurrente.
- [x] PDF : PDF.js, lecteur distinct du moteur Chromium qui produit les fichiers, relit les sorties publiques FR/EN, synthétique et multipage. La recette vérifie le code, le crédit, le texte extrait, le nombre de pages, l’annulation, l’échec d’écriture, la publication périmée et le retrait de l’image interdite.
- [x] Le parcours catalogue → enrichissement → validation → PDF est exécuté sur profil temporaire. Les PDF et catalogues de démonstration n’utilisent que des données fictives ; aucun catalogue utilisateur n’est ouvert.
- [x] Les résultats et limites figurent dans cette feuille et le README. La validation PDF automatique contrôle structure, texte et pagination ; aucun contrôle manuel sur une autre plateforme n’a été réalisé. La recette couvre macOS arm64 uniquement.

Les [accessoires et flight-cases](associations-logistique.md) arrivent ensemble en 0.6.0. Les ensembles et compatibilités accompagnent le calculateur en 0.7.0. Les catalogues PDF multiproduits, collections, plans de chargement, médiathèque et gestion documentaire complète restent hors de ce jalon.
