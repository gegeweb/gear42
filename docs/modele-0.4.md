# Gear42 0.4.0 · Révisions et sorties internes

## Étape 1 · Schéma 8 conservé

Le catalogue identifie la base, `article.id` la référence et `article_revision` le couple article et révision. L’identité et le statut viennent de la fiche enregistrée, les textes et usages de sa présentation. Les définitions, règles héritées, réponses ordonnées, mesures et calculs de la [0.3](modele-0.3.md) fournissent les valeurs retenues. Les UUID des lignes et cellules sont préservés dans l’instantané de travail. Les notes et preuves restent internes au catalogue.

Le premier export cible uniquement la révision courante enregistrée. Le processus principal relit la fiche de la fenêtre autorisée et contrôle la révision et le jeton du catalogue avant écriture. L’aperçu et le PDF utilisent le même modèle interne. Le libellé « Brouillon » qualifie le document même si la fiche est validée. Exporter ne modifie ni la révision ni le statut. Aucune copie du PDF dans SQLite.

Une proposition numérique acceptée reste dans le brouillon de fiche jusqu’à son enregistrement. La cellule conserve sa valeur, son unité et la référence de l’extrait dans les preuves existantes. Annuler la fiche abandonne également la proposition. Aucune migration nécessaire.

## Extensions proposées avant les lots suivants

| Objet futur             | Identité et rattachement                                                                                                     | Contrôles de reprise                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Image principale        | Ressource locale avec UUID, empreinte, type, droits et crédit. Affectation historisée à l’article, une seule image active.   | Conserver l’original hors SQLite dans le catalogue. Aucune image affectée par défaut.         |
| Proposition persistante | UUID, article et révision de départ, propriété et cellule éventuelle, extrait, preuve versionnée, méthode, état et décision. | Vérifier les verrous et les conflits avant acceptation. Conserver les preuves du schéma 8.    |
| Génération              | UUID, article et révision, langue, modèle versionné, empreinte des données, date, usage et résultat.                         | Distinguer annulation, erreur et réussite sans inventer d’historique pour les PDF précédents. |

Avant tout DDL, détailler les clés et contraintes du lot correspondant. Partir de la version effectivement installée, sauvegarder et migrer sur copie selon le [protocole existant](modele-0.3.md#4-exploitation-et-recette). Vérifier identités, révisions, preuves et médias sur deux ouvertures. Refuser les schémas futurs.

### Étape 2 validée — schéma 9

La migration 8 vers 9 ajoute deux tables vides après sauvegarde du catalogue. Les anciennes révisions restent sans photo. Chaque original immuable appartient à un article et réside dans media sous son UUID. La table image_asset conserve son empreinte SHA-256 et deux rendus JPEG orientés. article_image associe au plus une image courante à l’article avec source, crédit et autorisation. Le journal conserve ces références et métadonnées, sans octets. Retrait et remplacement conservent les originaux pour la restauration. Une sauvegarde complète inclut la base et media.

### Étape 3 · Décisions d’enrichissement

Le journal existant porte une liste facultative `enrichment` par révision. Aucun changement de schéma. L’UUID de proposition relie une décision différée à son réexamen. La propriété, la valeur précédente, l’expression originale, la source, la localisation, la méthode, la confiance et la décision sont figées dans cette révision. Une acceptation ajoute la preuve à la cellule ou à l’impédance dans la même transaction. Une décision seule ne modifie pas la validation. Le fichier complet reste hors du catalogue.

### Étape 4 · Schéma 10

La migration 9 vers 10 ajoute pdf_generation, sans reconstituer les exports antérieurs. Chaque tentative reçoit un UUID, l’article, la révision demandée, la langue, le modèle versionné, l’usage, la date UTC et le résultat. L’empreinte SHA-256 du HTML est renseignée après composition. Une tentative interrompue reste en cours. Aucun chemin ni octet du PDF ne figure dans cette table. La sauvegarde et la vérification des tables antérieures précèdent le remplacement de la base.

### Étape 5 · Échange CSV sans migration de schéma

Le profil CSV est un format d’échange simple, une ligne par article. Les en-têtes canoniques couvrent code, désignation, famille, marque, nature, modèle, SKU, traduction, impédance et poids. Les propriétés simples sont explicitement identifiées par `property:<UUID>`, leur traduction anglaise par `property_en:<UUID>` et leur unité par `unit:<UUID>`. Les identifiants de référentiel sont ceux du catalogue exporté. Les champs absents ou vides ne suppriment rien. Les champs textuels exportés commencent par une apostrophe pour signaler le texte aux tableurs et neutraliser les formules ; l’import Gear42 retire cette marque de protection.

La prévisualisation établit les correspondances par code actuel ou historique, puis par marque et SKU. Elle affiche les créations, modifications, lignes inchangées, doublons, conflits, rejets et limites de représentation. Une application CSV vérifie le jeton et les révisions, puis englobe le lot dans une transaction SQLite. Chaque révision conserve l’UUID du lot dans son journal JSON. Un rejet inattendu annule toutes les écritures de ce lot. Le format ne représente pas les images, descriptions, relations, règles locales ni propriétés multiples ou composées.
