# Gear42

Le référentiel libre du matériel technique · Gérald Niel · GeGeWeb.42

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="resources/branding/gear42-dark.png">
  <img alt="Gear42" src="resources/branding/gear42-light.png" width="360">
</picture>

Catalogue de références techniques pour les métiers du spectacle, y compris le backline. Publication PDF prioritaire. Projet personnel indépendant.

## État du projet

**Version locale 0.2.0** — Gestion des articles et des référentiels, présentation multilingue, historique, restauration, recherche et filtres. Les catalogues utilisent le schéma SQLite 3. Voir le [dossier technique](docs/architecture.md). Voir [les choix fonctionnels](docs/conception.md) et [les étapes de développement](ROADMAP.md).

**Démonstration** — Utiliser des données fictives. L’identification est persistante. Les limites des autres onglets sont précisées ci-dessous.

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

## Gérer les articles depuis le catalogue

Choisir une famille puis **+ Article**. Renseigner la désignation française et vérifier la famille principale. Le code suit le masque du catalogue jusqu’à une saisie manuelle. « Régénérer » réactive l’aperçu automatique. « Créer et ouvrir » attribue la référence définitive et ouvre la nouvelle fiche en brouillon dans sa propre fenêtre. Pour modifier une fiche existante, double-cliquer sur sa ligne puis choisir « Modifier ».

**Dupliquer** reprend les champs de base dans un formulaire modifiable. Choisir les données complémentaires à conserver. Les identifiants, les alias, les SKU, les références externes, les symboles, les validations et l’historique restent propres à la source. Le commentaire interne est décoché par défaut. Les traductions copiées sont à confirmer. Les usages communs restent liés et les usages locaux sont indépendants.

**Archiver** agit sur la fiche courante ou sur les lignes cochées après confirmation. Pour inverser l’opération, ouvrir « Archives », sélectionner les fiches et choisir « Désarchiver ». Les codes restent réservés.

## Recherche et filtres du catalogue

Utiliser **⌘F** puis saisir un ou plusieurs débuts de mots. Chaque mot doit correspondre à la même fiche. La recherche ignore la casse et les accents latins. Elle couvre les désignations FR/EN, la marque, le modèle, la référence interne, les codes et alias, les SKU actuels et anciens et les références externes. Le code courant reste affiché. Les anciens SKU sont signalés avec leur période.

**Code-barres / QR** recherche le contenu exact, avec un format facultatif. En présence de plusieurs fiches, choisir la bonne ligne. Aucune adresse lue n’est ouverte.

**Filtres** combine la famille et ses descendants, la marque, la nature, les deux statuts, le mot-clé, la source externe et le périmètre actif ou archivé. Le classement secondaire est inclus sauf si « Famille principale uniquement » est coché. Le tri propose aussi le code, la désignation ou la référence interne. « Réinitialiser » revient à toutes les fiches non archivées. « Reconstruire l’index » recalcule les termes sans créer de révisions.

## Vérifications sur macOS arm64

- `npm test` compile TypeScript et teste SQLite sur disque, les préférences, les saisies invalides et le refus d’une version future.
- `npm run build` compile le prototype et regroupe les ressources avec Vite.
- `npm run test:ui:search` vérifie la recherche, les filtres, la lecture exacte d’un QR et le passage aux archives dans un profil temporaire.
- `npm run test:ui:items` vérifie la gestion des articles depuis la fenêtre principale dans un profil temporaire.
- `npm run test:ui` reconstruit puis ouvre Electron avec un profil temporaire. Le parcours vérifié couvre deux catalogues, le filtre Enceintes, le double-clic, la modification, le passage en anglais et au thème clair, la signature et le retour au premier catalogue.

Le test graphique couvre également le brouillon partagé entre onglets, les mesures en français et anglais, la confirmation d’abandon et les onglets vides. Le test vérifie aussi le logo à roue dentée sur l’accueil, dans la barre principale et dans À propos, ainsi que son adaptation au thème système simulé.

**Compatibilité** — La première ouverture d’un catalogue de schéma 1 ou 2 le migre vers le schéma 3. Fermer les autres instances au préalable. Une sauvegarde complète est conservée dans un dossier voisin caché `.migration-…/backup`. Les anciennes versions de Gear42 nécessitent cette copie. Voir les [contrôles et la reprise](docs/migration-0.2.md).

## Essayer la maquette Identification

Dans une nouvelle démonstration, ouvrir la X8 puis choisir « Modifier ». Enregistrer conserve les champs d’Identification dans SQLite, y compris les classements, les références et les statuts. Annuler abandonne le brouillon. La X8 validée est un exemple réservé aux nouvelles démos. Les articles migrés arrivent en brouillon.

## Référentiels du catalogue

Depuis la fenêtre principale, ouvrir **Référentiels** pour gérer les familles, les marques, les mots-clés, les sources externes et le masque de code. Les noms français servent de repli aux libellés anglais absents. Les modifications partagées affichent les fiches concernées avant confirmation.

Le masque initial `{ref}` accepte aussi `{family}`, `{brand}` et `{model}`. Par exemple, avec les codes courts ENC et LA, `{family}-{brand}-{model}` produit `ENC-LA-X8`. Dans Identification, utiliser la flèche circulaire puis enregistrer pour appliquer le nouveau code. Un composant manquant permet toujours une saisie manuelle. Les anciens codes restent réservés. La simulation des codes-barres et QR montre le format et la valeur sans produire d’image.

## Validation et journal de la fiche

Dans Identification, choisir « Validé » après avoir renseigné la marque et le SKU ou justifié leur absence. Compléter le poids et les dimensions de transport dans Logistique pour les articles physiques. Les immatériels sont dispensés de ces mesures. Pour un ensemble réparti, indiquer le motif. Une modification significative impose « À vérifier ». Une note interne seule conserve la validation.

Depuis chaque onglet, ouvrir **Journal · R…** pour consulter une révision, filtrer les opérations ou comparer deux états. Pour restaurer des valeurs, terminer l’édition, choisir une source antérieure et la révision actuelle, cocher les champs puis saisir un motif. La restauration crée une révision supplémentaire. En cas de conflit, **Comparer** permet de choisir les valeurs du brouillon à reprendre avant un nouvel enregistrement.

## Essayer la maquette Présentation

Créer un catalogue de démonstration et ouvrir la X8, puis choisir Modifier et Présentation. Changer la langue du contenu avec FR ou EN. Modifier la description courte française, passer en anglais et consulter le texte de référence. Une traduction peut être confirmée ou reprise indépendamment des autres.

« + Propriété » insère une valeur obligatoire ou une mention conditionnelle entre parenthèses. Vider le poids dans Logistique ou l’impédance dans Technique, puis revenir à Présentation et choisir Aperçu public. L’aperçu indique les blocages et les replis. Il ne génère aucun fichier. Les boutons ↑ et ↓ changent l’ordre des usages. Le commentaire interne est accessible en consultation et exclu de l’aperçu public.

**Enregistrement local** — SQLite conserve les descriptions FR et EN, leur mise en forme, les liens, les champs dynamiques, les états de traduction, les usages ordonnés et le commentaire interne. Modifier le français conserve la traduction existante et signale les contenus à actualiser. Le collage importe le texte brut.

Dans « Applications et usages », cocher « Commun » à l’ajout pour partager un usage dans le catalogue. Le crayon modifie l’entrée commune après confirmation des fiches concernées. Le bouton ⧉ crée une copie propre à la fiche, au même rang.

## Essayer la maquette Technique

Ouvrir la X8 dans le catalogue de démonstration. Cliquer sur un KPI de la Vue d’ensemble pour atteindre sa propriété. Dans Technique, rechercher « fréquence », effacer la recherche et essayer le changement Hz/kHz en consultation. Choisir Modifier pour changer les étoiles, compléter la sensibilité, ajouter un connecteur ou ouvrir le détail d’une propriété avec « + ».

Dans Historique, comparer les deux révisions fictives de la X8. Saisir un motif puis choisir « Reprendre #1 » pour retrouver 126 dB SPL dans le brouillon. Annuler pour conserver la fiche initiale ou enregistrer pour actualiser les KPI.

Seule l’impédance de cet onglet persiste dans SQLite. Les autres valeurs, sources, verrous, KPI et révisions sont des exemples en mémoire par article et catalogue, réinitialisés au redémarrage. Voir le [périmètre de la maquette](docs/technique.md).

## Essayer la maquette Logistique

Ouvrir la X8 puis Logistique. Comparer les résultats pour huit et sept unités. Dans Modifier, essayer un autre conditionnement principal, les cotes de transport, la valeur unitaire et la rubrique Origine et douane. Solo et Quad sont des exemples fictifs.

Pour simuler une licence, ouvrir le second article de démonstration puis Modifier et choisir Immatériel dans Identification. Dans Logistique, saisir une valeur et sélectionner la X8 comme article associé. Pour une nouvelle validation, renseigner marque et SKU ou leurs motifs de dispense.

Dans cet onglet, la nature, le poids, les dimensions de transport et la justification de répartition sont conservés dans SQLite. Valeurs, devises, liens, autres cotes et données douanières restent en mémoire par article et catalogue. La devise par défaut est EUR. Aucune conversion ni production de carnet ATA. Voir le [périmètre détaillé](docs/fiche-logistique.md).

## Essayer la maquette Associations

Ouvrir la X8 puis Associations. Cliquer sur un titre pour consulter un aperçu de la fiche liée et sur « + » pour développer le lien. Choisir Modifier puis « + Association », rechercher CAB-01 et ajouter le câble au brouillon. Essayer de changer la capacité du FLY et consulter Logistique avant d’annuler. Pour tester une restauration, enregistrer le retrait motivé d’un lien puis ouvrir Historique en édition.

Les exemples et le journal sont propres au catalogue et restent en mémoire jusqu’à la fermeture de Gear42. Les liens de démonstration ne constituent pas des recommandations techniques. Voir les [limites de la maquette](docs/gestion-associations.md).

## Comparer deux fiches et essayer Médias et documents

Double-cliquer sur la X8 puis sur une autre référence dans le catalogue. Chaque fiche occupe sa propre fenêtre redimensionnable. Ouvrir deux fois le même article ramène sa fenêtre existante au premier plan. Utiliser « Fenêtre → Afficher le catalogue » ou ⇧⌘K sur macOS. Un changement de catalogue laisse chaque fiche attachée à son catalogue d’origine.

Sur la X8, choisir Documentation. Ouvrir une vignette ou le manuel, puis revenir avec Échap. Essayer les alertes, les chapitres et la simulation d’accès limité. Choisir Modifier, changer l’étoile, ouvrir le détail avec « + », changer une légende et ajouter le guide de montage. Enregistrer et rouvrir la fiche pendant la même session. Sur une référence sans ressource, passer directement par Modifier puis Médias et documents.

Les médias sont fictifs et restent en mémoire jusqu’à la fermeture de Gear42. Les fichiers, les droits et la lecture sont simulés. Voir le [périmètre exact de la maquette](docs/fiche-medias.md).
