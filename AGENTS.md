# Gear42 — Instructions de développement

## Principes fondateurs du produit

- Gear42 gère des catalogues et référentiels de références techniques; l’enrichissement assisté et la production documentaire sont des fonctions centrales.
- Une référence décrit un produit ou un élément immatériel, jamais un exemplaire physique individualisé.
- La gestion de stock et de parc est définitivement hors périmètre, y compris les quantités possédées/disponibles, mouvements, achats/ventes et suivi par numéro de série.
- Une référence n’a aucune quantité intrinsèque. Les capacités de conditionnement, compositions et simulations portent des quantités contextuelles et ne décrivent jamais la possession.
- Une fiche matérielle complète exige un code, une désignation, une famille principale, un poids net et trois dimensions positives; une marque fabricant réelle exige un SKU, tandis que Générique et Fabrication interne peuvent rester sans SKU.
- Les données techniques fondamentales ont vocation à être partagées entre catalogues utilisant la même référence; les associations peuvent être propres à chaque catalogue.
- La cible validée est un référentiel commun avec des catalogues logiquement distincts. SQLite reste le moteur par défaut; les autres moteurs relationnels ne sont pas réputés pris en charge avant implémentation et qualification.
- Les associations entre références sont limitées à un catalogue et à ses références actives. Une appartenance ou activation ne décrit jamais une possession ou une disponibilité.
- L’interopérabilité avec les ERP et systèmes tiers est une orientation future. Ces systèmes conservent leurs propres responsabilités métier, notamment stock, parc, tarifs et comptabilité.
- CSV et XLSX sont les formats tabulaires actuellement pris en charge; ODS est une orientation validée mais non implémentée, et XLS binaire est exclu. Ne pas annoncer un format ou moteur avant qualification.

## Prise de connaissance du projet

Lire `README.md`, `docs/conception.md` et `ROADMAP.md` avant de commencer.

Vérifier l'état du dépôt Git, la branche active, les modifications locales, la version applicative et les outils nécessaires.

Identifier le jalon confié et son périmètre à partir de la feuille de route et des instructions de l'utilisateur.

Dialoguer et documenter en français, coder en anglais. Conserver les choix validés et distinguer clairement les propositions des décisions acquises.

Mettre à jour la documentation et tester chaque incrément.

## Identité graphique

- Utiliser les logos originaux à roue dentée `gear42-dark.png` et `gear42-light.png` selon le thème effectif.
- Afficher « Gear42 — Don't PIMic! » dans À propos.

## Architecture et intégrité des données

- Isoler Electron, les services métier et les adaptateurs de données.
- Le processus de rendu ne manipule ni fichiers ni SQL directement.
- Prévoir des migrations versionnées et des tests de non-régression.
- Préserver la compatibilité des données existantes.
- Maintenir la cohérence des versions applicatives, des dépendances et du schéma de données.
- Respecter les architectures et plateformes effectivement qualifiées.
- Ne pas introduire de dépendance spécifique à une plateforme sans justification.

## Sécurité et confidentialité

- Conserver les bases, médias utilisateur, secrets, exports et fichiers générés hors de Git.
- Utiliser des données fictives ou les exemples du projet pour les tests et démonstrations.
- Ne jamais intégrer de secrets dans le code, les journaux, les tests, les artefacts ou l'historique Git.
- Ne pas contourner les protections du système, du sandbox ou du dépôt distant.
- Ne pas publier de dépôt ou de données sans autorisation explicite.
- Respecter la licence GPL-3.0-or-later et les licences des dépendances.

## Économie de tokens et maîtrise des quotas

- Privilégier les solutions simples, robustes et maintenables.
- Limiter chaque intervention au périmètre de la tâche demandée.
- Lire uniquement les fichiers et portions de code nécessaires après la prise de connaissance initiale du projet.
- Réutiliser le contexte déjà acquis pendant la session. Éviter les relectures et analyses redondantes.
- Privilégier les recherches ciblées aux explorations exhaustives du dépôt.
- Exclure des recherches les dépendances, fichiers générés, caches, médias et données utilisateur, sauf nécessité.
- Modifier uniquement les portions de code concernées. Éviter les réécritures intégrales et les refactorisations non demandées.
- Exécuter en priorité les tests ciblés, puis les tests de non-régression nécessaires à la validation de l'incrément.
- Limiter les sorties de commandes aux informations utiles au diagnostic.
- Éviter les longues explications intermédiaires, les reformulations et les comptes rendus redondants.
- Mettre à jour la documentation de manière incrémentale, sans recopier les informations existantes.
- Maîtriser la consommation des services externes, des API et des ressources d'intégration continue.
- Privilégier les simulations, les fournisseurs fictifs et les serveurs locaux pour les tests.
- Ne pas engager de dépenses supplémentaires non autorisées.
- Ne jamais sacrifier la sécurité, l'intégrité des données ou la fiabilité du code au profit d'une économie de tokens ou de ressources.

## Mode de développement autonome

Par défaut, travailler en autonomie jusqu'à l'achèvement du jalon confié, conformément à la feuille de route.

Enchaîner l'analyse, l'implémentation, les tests, les corrections et la documentation sans validation intermédiaire lorsque les décisions relèvent de l'exécution technique courante.

Ne pas interrompre le travail pour un simple compte rendu d'avancement.

Réserver les demandes de validation humaine aux décisions structurantes, aux ambiguïtés fonctionnelles majeures, aux risques de perte de données, aux dépenses supplémentaires non autorisées, aux autorisations système incontournables et aux blocages persistants.

Préserver les modifications locales existantes.

Ne pas étendre le périmètre du jalon sans autorisation. Consigner les améliorations hors périmètre dans la feuille de route ou la dette technique.

### Conditions d'arrêt du développement autonome

Une tâche ou un jalon incomplet ne constitue pas une condition d'arrêt.

Toute fonctionnalité manquante relevant du périmètre confié doit être intégrée aux travaux à poursuivre immédiatement, sans attendre une nouvelle instruction.

Les comptes rendus intermédiaires sont informatifs et ne doivent pas interrompre l'exécution.

La réussite des tests existants ne constitue pas une preuve d'achèvement des fonctionnalités nouvelles.

L'exécution autonome ne doit s'arrêter que dans les situations suivantes :

- Achèvement effectif du jalon confié.
- Décision humaine indispensable.
- Autorisation de sécurité incontournable.
- Risque significatif pour les données ou le projet.
- Blocage technique persistant empêchant toute progression utile.
- Limite imposée par l'environnement d'exécution.

## Tests et qualification

- Tester les fonctionnalités nouvelles et les corrections apportées.
- Exécuter les tests de non-régression nécessaires.
- Vérifier la compilation et les parcours Electron concernés.
- Ne jamais désactiver ou affaiblir un test dans le seul but d'obtenir une validation.
- Distinguer les tests effectivement exécutés des vérifications statiques.
- Distinguer la qualification automatisée de la validation manuelle sur un poste utilisateur.
- Documenter les résultats, les limitations et les anomalies résiduelles.
- Conserver les mesures de performance significatives comme références de non-régression.

### Exécution des tests Electron sous macOS

- Le démarrage d’Electron dans le sandbox Codex peut échouer avant le chargement de l’application en raison des restrictions d’accès aux services natifs de macOS, notamment Launch Services.
- Ce comportement a été identifié lors de la qualification 0.10.0. Il ne constitue pas, à lui seul, une régression de Gear42.
- Lorsque les symptômes correspondent à ce problème connu, exécuter les tests Electron concernés hors sandbox avec une demande d’élévation justifiée, en utilisant les règles d’approbation persistantes et le mécanisme auto_review configuré.
- Si une règle persistante couvre déjà la commande, l’utiliser directement.
- Utiliser l’environnement Node.js mutualisé via fnm, sélectionné par `.node-version` (Node.js 24.24.0, npm/npx 11.6.2); ne pas réintroduire d’installation Node.js locale dans `.tools`.
- Préserver le mécanisme DevelopmentRuntime, qui copie la distribution Electron du projet dans le stockage utilisateur pour `npm start`.
- Ne pas multiplier les tentatives dans le sandbox lorsque cette limitation est identifiée.
- Ne pas modifier le runtime Electron, désactiver les protections macOS, affaiblir les tests ou modifier la configuration de sécurité pour contourner cette limitation.
- Si l’exécution hors sandbox échoue également, procéder à un véritable diagnostic de régression.
- Ne jamais déclarer un test réussi sans exécution effective.

Références : [docs/feuille-0.10.md](docs/feuille-0.10.md) et [docs/qualification-publique.md](docs/qualification-publique.md).

Pour les recettes locales isolées, utiliser les commandes et garanties de [docs/protocole-recette.md](docs/protocole-recette.md). Ne jamais réutiliser de catalogue ou clé API réel; une capture produite n’est pas une inspection visuelle. Conserver les preuves utiles et déclarer les limites des chemins natifs du système.

### Intégration continue

Maîtriser la consommation des ressources GitHub Actions.

La stratégie cible est la suivante :

- Modifications exclusivement documentaires : ne pas déclencher de qualification complète lorsque l'absence d'impact technique est vérifiée.
- Développement courant : privilégier les tests locaux, les tests ciblés et une CI légère.
- Qualification de jalon : exécuter la matrice complète des plateformes cibles.
- Déclenchement manuel : permettre une qualification complète à la demande.

Respecter la configuration effective des workflows. Toute évolution de la stratégie CI doit être réalisée explicitement et documentée.

Ne pas contourner les quotas, budgets ou restrictions de facturation.

Une qualification complète doit identifier le commit testé, les plateformes, les architectures, les versions des outils et les résultats obtenus.

Conserver les rapports de qualification significatifs avant expiration des artefacts.

## Gestion du dépôt Git

- Vérifier l'état du dépôt avant toute intervention.
- Préserver les modifications préexistantes de l'utilisateur.
- Ne pas intégrer au commit des modifications étrangères à la tâche confiée.
- Vérifier le diff et l'index avant chaque commit autorisé.
- Exclure les secrets, données utilisateur et fichiers générés.
- Produire des commits cohérents et explicites.
- Privilégier les push ordinaires.
- Ne pas réécrire l'historique ni effectuer de push forcé sans autorisation spécifique.

Aucun commit, push, tag, déploiement ou publication sans autorisation explicite.

Une autorisation peut couvrir plusieurs commits et push successifs dans le périmètre d'un jalon. Dans ce cas, poursuivre en autonomie dans les limites accordées, sans solliciter une nouvelle validation pour chaque opération.

La création d'un tag de version, la publication d'une release et la modification de la visibilité du dépôt nécessitent une autorisation explicite distincte.

## Clôture d'un jalon

Avant de proposer la clôture :

- Vérifier l'achèvement du périmètre fonctionnel.
- Vérifier les tests et la qualification nécessaires.
- Vérifier la cohérence des versions et des migrations.
- Actualiser le README, la feuille de route et la documentation concernée.
- Documenter les limitations et la dette technique résiduelle.
- Vérifier l'état du dépôt et les modifications locales.
- Présenter les références des commits et des éventuels runs de qualification.

Produire un bilan consolidé et concis comprenant les modifications, les tests, les résultats, les limitations et la prochaine étape.

Ne pas commencer le jalon suivant sans autorisation, sauf si celle-ci a déjà été explicitement accordée.
