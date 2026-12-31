# Gear42 0.6.0 — Accessoires et conditionnements

**Périmètre :** premier incrément persistant des associations, avec accessoires, articles de conditionnement, capacité par paire et préférence de conditionnement. Le jalon 0.5.0 (échanges complets XLSX/CSV et revue fournisseur) est validé séparément.

## Étapes et critères de validation

1. ✅ **Modèle et migration.** Schéma source 10 documenté ; migration transactionnelle vers 11 ; validation de structure, empreinte des données article/mesures/révisions, clés étrangères et réouverture. Les exemples de session `BOX-*` et les liens fictifs ne sont pas convertis en données.
2. ✅ **Données physiques et associations.** Les conditionnements sont des articles normaux. Chaque lien persiste UUID, extrémités, révision, capacité entière positive, état, motif et événement append-only. L’inverse se calcule à la lecture. Les profils physiques existants restent inchangés.
3. ✅ **Accessoires.** `HAS_ACCESSORY` est un lien orienté consultable depuis les deux fiches, avec préférence de publication par côté. La recherche couvre le code, les anciens codes, le SKU, le nom et le modèle ; aucun lien fictif en mémoire.
4. ✅ **Édition et publication.** Le brouillon partagé est enregistré atomiquement après contrôle du jeton et des révisions des deux extrémités. Les fenêtres sont actualisées. Les contraintes refusent les auto-liens, doublons, types incompatibles, références d’un autre catalogue, capacités invalides et retrait sans motif. Les liens vers des articles non validés ou archivés restent internes au PDF.
5. ✅ **Recette.** La recette Electron crée un accessoire et un conditionnement réels, lie les deux à une enceinte, enregistre capacité et préférence, recherche par code, modifie la note depuis la fiche inverse et vérifie les valeurs après fermeture/réouverture. Les tests métier couvrent migration, concurrence obsolète, rollback, retrait/restauration, préférences, journal et filtrage PDF FR/EN.

## Hors périmètre 0.6

Les compatibilités, ensembles, variantes, alternatives et remplacements, configurations mixtes, calculateur logistique et gestion documentaire restent au jalon 0.7 ou en V2 conformément à [la conception validée](associations-logistique.md). Aucun stock, réservation ou tournée n’est ajouté.

## Avancement

- **Validations :** `npm test` (108 tests), `npm run test:ui`, `npm run test:ui:product` et `npm run test:ui:csv` passent. Les parcours UI ciblés recherche, articles, technique, PDF et image ont également été exécutés.
- **État :** 0.6.0 validée localement sur macOS arm64 ; version du paquet 0.6.0 et schéma SQLite 11 concordants. La clôture locale est enregistrée dans Git sans publication distante. Windows, Linux et les autres architectures restent à valider avant diffusion.

## Dette de reprise

Les relations et leur journal ne résident plus dans la session. Le profil logistique étendu et son calculateur restent en mémoire et au périmètre 0.7 ; les seules mesures déjà persistées continuent d’utiliser leurs colonnes existantes. Aucune donnée fictive `BOX-*` n’est migrée ni créée comme article. Le profil XLSX simple introduit dans le travail 0.5 ne modifie pas le schéma SQLite.
