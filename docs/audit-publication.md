# Préparation à la publication publique

État de l’examen local : 2027-01-01. Cet audit est heuristique et ne garantit
pas l’absence absolue d’informations sensibles ou de droits tiers. Aucune
visibilité GitHub, ref, dépendance, workflow ou donnée locale n’a été changée
pour l’établir.

## État Git et historique

- Checkout propre au départ, branche `main` au commit
  `2f99cb3a9dc030970bd05a26b9fc71a2b53d8311`, alignée avec `origin/main`.
- 24 commits accessibles et six tags (`v0.4.0` à `v0.10.0`). Le tag
  `v0.10.0` reste attaché à
  `49ff2bcbe25f0a9d8f2b713f7c5561af698b3251`.
- Aucune réécriture d’historique n’est proposée. L’identité de commit
  `Gérald Niel <gerald.niel@gegeweb.org>` apparaît dans les 24 commits; la
  publication de l’adresse est explicitement acceptée par le mainteneur.
- `tests/answers.cjs` utilise `source: "/Users/PRIVATE"` comme fixture
  synthétique de chemin. `PRIVATE` est un marqueur littéral anonymisé, sans
  nom de compte, machine ou chemin utilisateur réel. La fixture peut rester
  inchangée.

## Contrôles de sécurité et contenu

Les recherches de motifs de clés privées, jetons GitHub, clés AWS, clés
OpenAI et en-têtes Bearer dans les objets accessibles n’ont donné aucune
correspondance. Les occurrences génériques `token`, `secret` et `apiKey`
sont des identifiants de révision, des noms de variables ou du code de
gestion des fournisseurs, pas des valeurs de secrets détectées. Ces
recherches ne remplacent pas un scanner spécialisé et une revue humaine.

Les fichiers suivis ne contiennent pas de base SQLite, catalogue utilisateur,
export, média de fiche ou fichier de credentials détecté par nom. Les PNG
actuellement suivis sont les deux variantes de marque documentées. Les
exemples de catalogues sont fictifs. `.gitignore` exclut `node_modules/`, `dist/`,
`release/`, `.env*`, `.tools/`, `.qualification-logs/`, `media/`, `exports/`,
`catalogs/`, `*.sqlite*` et `.DS_Store`. Les exclusions n’effacent pas un
fichier déjà suivi; l’inventaire de l’historique n’a relevé aucun candidat
de ces types.

Les occurrences de chemins absolus repérées sont des éléments de recette ou
des cas de test. Outre `/Users/PRIVATE`, la documentation décrit des chemins
de lancement génériques comme `~/Library/Application Support/...`; aucun
chemin personnel concret n’a été confirmé dans les refs examinées.

## Fichiers binaires et provenance

Deux PNG sont actuellement suivis dans `resources/branding/` :
`gear42-dark.png` et `gear42-light.png`, les variantes du logo à roue
dentée. Ils sont conservés comme fixtures des tests image et XLSX. L’identité
graphique courante est fournie par `gear42.svg`, `gear42-icon.svg`, son PNG
dérivé `gear42-icon.png` et `favicon.svg`; leurs conditions sont documentées dans
`resources/branding/LICENSE.md` et ne revendiquent pas de droits exclusifs,
marque déposée ni titularité juridiquement établie.

Le logo vintage n’est plus maintenu ni utilisé par le projet et a été retiré
de l’arborescence active sans réécriture de l’historique. Sa présence dans
l’historique Git est volontairement conservée. Son blob
`cf8fdf88c66e6da1e33f5178ee8070603fad5591` est présent à partir du commit
`8eee3eab635d2b196c04a85ce14ca6f9200c953a`, ancêtre des six tags, dont
`v0.10.0`. Le mainteneur autorise explicitement la publication de cet
historique, y compris cette ressource graphique historique, dans la limite
des droits qu’il est habilité à accorder. Cette autorisation ne constitue
pas une revendication de droits exclusifs ni une garantie concernant les
éventuels droits de tiers. L’origine exacte et les références visuelles du
logo vintage ne sont pas établies; cette limite est consignée, mais
l’autorisation du mainteneur de publier les refs historiques est désormais
confirmée.

Aucun autre média binaire de contenu tiers n’a été relevé dans les chemins
suivis. Les contenus PDF générés par tests sont temporaires et ignorés.

## Licences

`LICENSE` est le texte GPL v3 officiel existant et demeure inchangé.
`package.json` déclare `GPL-3.0-or-later`; aucune balise SPDX par fichier
source n’a été détectée. `LICENSE-DOCS` décrit le périmètre proposé CC BY-SA
4.0 et renvoie au texte juridique officiel. Les exemples de code, données,
logos et ressources tierces sont exclus par défaut de ce périmètre.

`THIRD_PARTY_LICENSES.md` inventorie 103 entrées du lockfile npm v3 et leurs
déclarations SPDX. L’unique `BlueOak-1.0.0` est `graceful-fs` 4.2.12,
dépendance de développement transitive de `@electron/get` 5.1.1. Il n’est
pas importé par l’application ni identifié dans le build ou un paquet Gear42
actuel. Le texte officiel demande de remettre son texte ou un lien à chaque
destinataire; `NOTICE.md` fournit le lien officiel. Aucune incompatibilité
avec GPL-3.0-or-later n’a été identifiée pour cet usage isolé. Cela reste
conditionné au contenu réel de tout futur paquet. L’arbre installé n’est pas
identique aux versions exactes verrouillées dans tous les cas; il n’a pas
été réinstallé. Les notices exactes d’Electron, Chromium, Node.js et de leurs
composants devront être vérifiées sur l’artefact exact avant tout paquet.
`NOTICE.md` ne remplace pas les textes de licences requis.

## Workflow et réglages GitHub recommandés

Le workflow actuel se déclenche sur `push`, `pull_request` et
`workflow_dispatch`, avec `permissions: contents: read`. Il n’accorde pas
de droit d’écriture du `GITHUB_TOKEN` et n’appelle aucun workflow tiers. Il
utilise les tags majeurs `actions/checkout@v7`, `actions/setup-node@v7` et
`actions/upload-artifact@v6`; une mise à jour future pourra épingler leurs
SHA complets (ou employer un lockfile de dépendances de workflow) et
documenter l’entretien de ces références.

À configurer ou vérifier dans GitHub après approbation de publication :

1. Conserver les permissions par défaut en lecture seule et ne donner à
   chaque job que ses droits nécessaires.
2. Garder l’approbation des workflows de forks pour les nouveaux
   contributeurs (au minimum les primo-contributeurs); ne pas utiliser
   `pull_request_target` pour exécuter le code d’un fork.
3. Activer le signalement privé des vulnérabilités; vérifier le formulaire
   Security après ouverture publique.
4. Créer une ruleset de branche ciblant `main` qui bloque force-push et
   suppression, sans rendre les pull requests obligatoires pour les mises à
   jour directes du mainteneur. Cela garde le push ordinaire disponible tout
   en interdisant le déplacement forcé de la branche. Les contributions
   externes passent par fork et pull request, avec revue manuelle avant
   fusion. Ne pas ajouter de bypass à la règle anti-force-push. Si une
   obligation de pull request est décidée plus tard, tester séparément la
   règle et son exception mainteneur avant activation.
5. Garder les forks autorisés pour permettre les contributions, mais
   modérer les issues et approuver les workflows externes selon le réglage
   GitHub.
6. Restreindre les actions autorisées aux actions nécessaires et considérer
   l’exigence d’épinglage SHA complet.
7. Le workflow actuel lance sa matrice complète sur chaque `push` et
   `pull_request`, ainsi que manuellement avec `workflow_dispatch`. Garder
   l’approbation des forks activée et éviter les relances manuelles sans
   raison. L’optimisation des déclencheurs et de la matrice reste une
   intervention CI distincte; aucun workflow n’est modifié ici.

Selon la documentation GitHub consultée le 2027-01-01, les règles de
protection des branches et les rulesets sont disponibles sur les dépôts
publics GitHub Free. Un ruleset peut bloquer force-push et suppression tout
en laissant au mainteneur son flux de push direct si aucune obligation de
pull request n’est activée. Le signalement privé des vulnérabilités est disponible pour
les dépôts publics sur GitHub.com et doit être activé par un
propriétaire/administrateur. Les réglages de permission Actions, d’approbation
des forks et de sélection d’actions sont disponibles au dépôt. L’usage des
runners GitHub hébergés standards est gratuit pour les dépôts publics; les
gros runners peuvent être payants et le stockage des artefacts reste à
surveiller. Les options effectives du compte et de l’organisation n’ont pas
été inspectées.

Références : [protection des branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches), [règlesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets), [réglages GitHub Actions et approbation des forks](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository), [facturation Actions](https://docs.github.com/en/actions/concepts/billing-and-usage), [signalement privé](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately), [épinglage des actions](https://docs.github.com/en/actions/reference/security/secure-use).

## Avant de changer la visibilité

- L’autorisation du mainteneur couvre explicitement la publication des refs
  historiques, y compris le logo vintage retiré, dans la limite des droits
  qu’il peut accorder. Les éventuels droits de tiers et l’origine visuelle
  détaillée restent incertains; l’autorisation n’est pas une garantie à leur
  sujet.
- Le périmètre et le texte de `resources/branding/LICENSE.md` couvrent les
  ressources SVG courantes et les PNG historiques conservés comme fixtures.
- Confirmer que `LICENSE-DOCS` correspond au texte officiel CC BY-SA 4.0
  attendu; son URL canonique est fournie.
- Revoir les licences amont et notices pour tout paquet installable futur.
- Dans GitHub, confirmer branche par défaut, approbations des forks,
  permissions Actions, protection de `main`, actions autorisées et
  signalement privé.
- Relire une dernière fois le diff et l’ensemble des refs publiques visées.
- Effectuer ensuite le changement de visibilité par une action explicite
  du propriétaire du dépôt. Cette intervention n’a pas fait ce changement.
