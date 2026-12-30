# Gear42

Le référentiel libre du matériel technique · Gérald Niel · GeGeWeb.42

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="resources/branding/gear42-dark.png">
  <img alt="Gear42" src="resources/branding/gear42-light.png" width="360">
</picture>

Catalogue de références techniques pour les métiers du spectacle, y compris le backline. Publication PDF prioritaire. Projet personnel indépendant.

## État du projet

Prototype 0.1.0 validé et conservé dans le commit local `8eee3ea`. Version en cours de développement 0.2.0-dev.0. Voir le [dossier technique](docs/architecture.md). Voir [les choix fonctionnels](docs/conception.md) et [les étapes de développement](ROADMAP.md).

**Limite de la démonstration** — après redémarrage, un poids modifié peut être conservé alors que le code et le statut de validation reprennent leurs valeurs initiales. Utiliser des données fictives. Voir la [revue des six onglets](docs/revue-0.2.md).

## Licences retenues

Code GPL-3.0-or-later, documentation et modèles CC BY-SA 4.0, dictionnaires génériques initiaux CC0-1.0. Les données utilisateur et les ressources tierces conservent leurs droits respectifs. Les textes de licence et le statut du logo restent à documenter avant diffusion.

## Démarrage local

Dans ce répertoire sur le Mac de développement, activer les outils privés pour la session du terminal puis lancer l’application.

```sh
export PATH="$PWD/.tools/node_modules/.bin:$PWD/.tools:$PATH"
npm start
```

Sur une installation neuve, prévoir Node 24 et npm 11, puis exécuter `npm ci` avant `npm start`. Le dossier .tools est propre au poste et ignoré par Git.

Créer un catalogue de démonstration ou choisir un catalogue existant. Double-cliquer sur une référence puis choisir Modifier. La fiche permet de modifier la désignation, la description, l’impédance et le poids net. Enregistrer revient à la consultation. Les onglets vides sont masqués en lecture. Les données restent dans le sous-dossier catalogs du répertoire userData d’Electron. Chaque nouveau catalogue démarre en français et en thème sombre.

## Vérifications sur macOS arm64

- `npm test` compile TypeScript et teste SQLite sur disque, les préférences, les saisies invalides et le refus d’une version future.
- `npm run build` compile le prototype et regroupe les ressources avec Vite.
- `npm run test:ui` reconstruit puis ouvre Electron avec un profil temporaire. Le parcours vérifié couvre deux catalogues, le filtre Enceintes, le double-clic, la modification, le passage en anglais et au thème clair, la signature et le retour au premier catalogue.

Le test graphique couvre également le brouillon partagé entre onglets, les mesures en français et anglais, la confirmation d’abandon et les onglets vides. Le test vérifie aussi le logo à roue dentée sur l’accueil, dans la barre principale et dans À propos, ainsi que son adaptation au thème système simulé.

**Compatibilité** — L’ouverture d’un catalogue 0.1.0 en 0.2.0-dev.0 fait passer sa base au schéma 2. La 0.1.0 ne pourra plus ouvrir cette base. Pour conserver un exemplaire compatible, copier le dossier du catalogue, application fermée, avant ouverture. Pour découvrir tous les champs préremplis, créer une nouvelle démo et consulter la X8.

## Essayer la maquette Identification

Dans un catalogue de démonstration, ouvrir la X8 par double-clic puis choisir « Modifier ». La désignation française, la description, l’impédance et le poids net sont enregistrés dans SQLite. Les autres contrôles d’Identification utilisent des exemples en mémoire, distincts pour chaque article et catalogue. Enregistrer conserve ces exemples jusqu’à la fermeture de Gear42. Annuler abandonne le brouillon.

Essayer de changer le modèle, de régénérer le code avec la flèche circulaire et d’ouvrir les rubriques en bas du formulaire. Le sélecteur de familles, les marques suggérées, les mots-clés, les sources et la langue de référence française sont prédéfinis pour cette démonstration. La simulation des codes-barres et QR montre le format et la valeur, sans produire d’image.

Le masque de démonstration combine les codes de famille et de marque avec le modèle ou la référence interne. Les historiques, les contrôles de doublons et les transitions de validation illustrent le parcours. La recherche par alias, les contrôles complets des SKU, la gestion des référentiels et la publication restent à développer.

## Essayer la maquette Présentation

Créer un catalogue de démonstration et ouvrir la X8, puis choisir Modifier et Présentation. Changer la langue du contenu avec FR ou EN. Modifier la description courte française, passer en anglais et consulter le texte de référence. Une traduction peut être confirmée ou reprise indépendamment des autres.

« + Propriété » insère une valeur obligatoire ou une mention conditionnelle entre parenthèses. Vider le poids dans Logistique ou l’impédance dans Technique, puis revenir à Présentation et choisir Aperçu public. L’aperçu indique les blocages et les replis. Il ne génère aucun fichier. Les boutons ↑ et ↓ changent l’ordre des usages. Le commentaire interne est accessible en consultation et exclu de l’aperçu public.

**Persistance de cette maquette** — dans Présentation, seul le texte brut de la description détaillée française modifiée est conservé dans SQLite (limite actuelle de 4 000 caractères). Les propriétés insérées y sont converties en texte lors de cet enregistrement. La mise en forme, les liens dynamiques, les textes courts, les traductions, les usages et les commentaires internes restent en mémoire par article et catalogue jusqu’à la fermeture de l’application. Utiliser des exemples fictifs. Le collage importe le texte brut.

## Essayer la maquette Technique

Ouvrir la X8 dans le catalogue de démonstration. Cliquer sur un KPI de la Vue d’ensemble pour atteindre sa propriété. Dans Technique, rechercher « fréquence », effacer la recherche et essayer le changement Hz/kHz en consultation. Choisir Modifier pour changer les étoiles, compléter la sensibilité, ajouter un connecteur ou ouvrir le détail d’une propriété avec « + ».

Dans Historique, comparer les deux révisions fictives de la X8. Saisir un motif puis choisir « Reprendre #1 » pour retrouver 126 dB SPL dans le brouillon. Annuler pour conserver la fiche initiale ou enregistrer pour actualiser les KPI.

Seule l’impédance de cet onglet persiste dans SQLite. Les autres valeurs, sources, verrous, KPI et révisions sont des exemples en mémoire par article et catalogue, réinitialisés au redémarrage. Voir le [périmètre de la maquette](docs/technique.md).

## Essayer la maquette Logistique

Ouvrir la X8 puis Logistique. Comparer les résultats pour huit et sept unités. Dans Modifier, essayer un autre conditionnement principal, les cotes de transport, la valeur unitaire et la rubrique Origine et douane. Solo et Quad sont des exemples fictifs.

Pour simuler une licence, ouvrir le second article de démonstration puis Modifier et choisir Immatériel dans Identification. Dans Logistique, saisir une valeur et sélectionner la X8 comme article associé. Pour une nouvelle validation, renseigner marque et SKU ou leurs motifs de dispense.

Dans cet onglet, seul le poids est conservé dans SQLite. Nature, dispenses, valeurs, devises, liens, cotes et données douanières restent en mémoire par article et catalogue. La devise par défaut est EUR. Aucune conversion ni production de carnet ATA. Voir le [périmètre détaillé](docs/fiche-logistique.md).

## Essayer la maquette Associations

Ouvrir la X8 puis Associations. Cliquer sur un titre pour consulter un aperçu de la fiche liée et sur « + » pour développer le lien. Choisir Modifier puis « + Association », rechercher CAB-01 et ajouter le câble au brouillon. Essayer de changer la capacité du FLY et consulter Logistique avant d’annuler. Pour tester une restauration, enregistrer le retrait motivé d’un lien puis ouvrir Historique en édition.

Les exemples et le journal sont propres au catalogue et restent en mémoire jusqu’à la fermeture de Gear42. Les liens de démonstration ne constituent pas des recommandations techniques. Voir les [limites de la maquette](docs/gestion-associations.md).

## Comparer deux fiches et essayer Médias et documents

Double-cliquer sur la X8 puis sur une autre référence dans le catalogue. Chaque fiche occupe sa propre fenêtre redimensionnable. Ouvrir deux fois le même article ramène sa fenêtre existante au premier plan. Utiliser « Fenêtre → Afficher le catalogue » ou ⇧⌘K sur macOS. Un changement de catalogue laisse chaque fiche attachée à son catalogue d’origine.

Sur la X8, choisir Documentation. Ouvrir une vignette ou le manuel, puis revenir avec Échap. Essayer les alertes, les chapitres et la simulation d’accès limité. Choisir Modifier, changer l’étoile, ouvrir le détail avec « + », changer une légende et ajouter le guide de montage. Enregistrer et rouvrir la fiche pendant la même session. Sur une référence sans ressource, passer directement par Modifier puis Médias et documents.

Les médias sont fictifs et restent en mémoire jusqu’à la fermeture de Gear42. Les fichiers, les droits et la lecture sont simulés. Voir le [périmètre exact de la maquette](docs/fiche-medias.md).
