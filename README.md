# Gear42

Le référentiel libre du matériel technique · Gérald Niel · GeGeWeb.42

![Logo Gear42](resources/branding/gear42-vintage.png)

Catalogue de références techniques pour les métiers du spectacle, y compris le backline. Publication PDF prioritaire. Projet personnel indépendant.

## État du projet

Prototype local 0.1.0 exécutable. Voir le [dossier technique](docs/architecture.md). Voir [les choix fonctionnels](docs/conception.md) et [les étapes de développement](ROADMAP.md).

## Licences retenues

Code GPL-3.0-or-later, documentation et modèles CC BY-SA 4.0, dictionnaires génériques initiaux CC0-1.0. Les données utilisateur et les ressources tierces conservent leurs droits respectifs. Les textes de licence et le statut du logo restent à documenter avant diffusion.

## Démarrage local

Dans ce répertoire sur le Mac de développement, activer les outils privés pour la session du terminal puis lancer l’application.

```sh
export PATH="$PWD/.tools/node_modules/.bin:$PWD/.tools:$PATH"
npm start
```

Sur une installation neuve, prévoir Node 24 et npm 11, puis exécuter `npm ci` avant `npm start`. Le dossier .tools est propre au poste et ignoré par Git.

Créer un catalogue de démonstration ou choisir un catalogue existant. Double-cliquer sur une référence puis choisir Modifier. Seule la désignation est modifiable dans cette étape. Les données restent dans le sous-dossier catalogs du répertoire userData d’Electron. Chaque nouveau catalogue démarre en français et en thème sombre.

## Vérifications sur macOS arm64

- `npm test` compile TypeScript et teste SQLite sur disque, les préférences, les saisies invalides et le refus d’une version future.
- `npm run build` compile le prototype et regroupe les ressources avec Vite.
- `npm run test:ui` reconstruit puis ouvre Electron avec un profil temporaire. Le parcours vérifié couvre deux catalogues, le filtre Enceintes, le double-clic, la modification, le passage en anglais et au thème clair, la signature et le retour au premier catalogue.

Le thème système, le redimensionnement et la confirmation d’abandon restent à vérifier manuellement. Les collections, les onglets métier détaillés, les publications et la distribution ne sont pas inclus dans cet incrément.
