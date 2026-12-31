# Gear42 0.7.0 — Compatibilités et calcul logistique

**État :** validée localement sur macOS arm64. Clôture Git locale par commit et tag annoté `v0.7.0`, sans publication distante.

**Périmètre repris de la conception validée :** compatibilités contextualisées, besoins et ensembles, profils physiques et données de transport, chargements mixtes et pesées, calcul simple et comparaison multiréférence, puis restitution dans les fiches et le PDF. Réutiliser les articles, relations `HAS_ACCESSORY` et `PACKAGED_IN` et le schéma 11 livrés en 0.6. Aucun stock, réservation, tournée, liste logistique enregistrée, plan de colisage ou document logistique (V2).

## Avancement validé

- Les migrations transactionnelles 11→12 et 12→13 ajoutent les profils logistiques et de planification versionnés sans remplacer les identités d’association. Les profils participent au journal, aux révisions et aux restaurations d’article.
- Les compatibilités gardent leurs critères par UUID, opérations, groupes AND/OR, exigence/recommandation, sources, déclarations et décisions humaines motivées. Les avis liés aux révisions deviennent à réexaminer lorsque les données changent. Une exclusion de sécurité bloque la recommandation et l’arbitrage ne peut pas faire passer un critère requis en échec.
- Les besoins, quantités, portées, groupes, candidats, capacités et modes de partage sont persistants. Les compositions d’ensembles s’agrègent récursivement et refusent les cycles. Le résolveur essaie les alternatives, conserve les affectations indivisibles et limite le partage aux ressources explicitement mutualisables.
- Les configurations conservent leurs contenus, accessoires fixes ou par unité, compartiments, tare, limites, variantes partielles autorisées et statut. Les pesées gardent date, source, preuve et révision de configuration ; une mesure contradictoire ou périmée n’est pas retenue.
- Le calculateur pur est testé pour les cinq scénarios M/P, les plafonds et capacités communes, les minima indépendants, les compromis non dominés, les masses et les recherches interrompues. L’interface soumet le calcul à un worker remplaçable/annulable. Elle n’utilise pas une pesée pleine pour une variante partielle.
- La fiche expose les trois parcours FR/EN. Les aperçus et PDF filtrent les besoins, compositions, avis et configurations selon l’option de publication, la validation, l’état actif et les révisions applicables.
- Validation finale : `npm run build`, `npm test` (129/129), puis `test:ui:search`, `test:ui:items`, `test:ui:technical`, `test:ui:pdf`, `test:ui:image`, `test:ui:product`, `test:ui:csv`, `test:ui` et `test:ui:planner`, exécutés avec Electron hors sandbox sur macOS arm64. Les tests emploient des catalogues temporaires. Vite signale encore un bundle principal supérieur à 500 kB ; la compilation réussit.

## Étapes et critères de validation

### 1. Modèle, migration et calculs sans effet de bord

- Cartographier le schéma 11 et les structures de session existantes. Définir avant le DDL les identités stables, révisions, preuves et liens vers articles, propriétés et configurations.
- Étendre les relations sans changer leurs UUID ni invalider les associations déjà persistées. Stocker les paramètres métier et décisions humaines ; dériver les inverses, totaux et conclusions.
- Versionner la migration suivante et vérifier la structure, les clés étrangères, l’inventaire de données, le journal, les sauvegardes et la réouverture. Ne pas importer les exemples de session comme données utilisateur.
- **Validation :** migration 11→nouveau schéma et ouverture des catalogues neufs, anciens, incomplets et déjà migrés ; interruption sans perte ; schéma futur refusé ; calculs de prévisualisation en lecture seule.
- **Tests :** migration SQLite sur disque, isolation des catalogues, concurrence et annulation.

### 2. Compatibilités explicables

- Déclarer domaine, usage, mode, conditions, source et critères réutilisables par UUID. Autoriser les essais de deux articles sans créer de relation.
- Comparer unités normalisées, plages ouvertes/fermées, options et valeurs structurées sur la même occurrence. Distinguer absent, zéro et faux.
- Restituer Compatible, Sous conditions, Incompatible, Indéterminé ou En conflit. Séparer les éléments sourcés, le calcul et l’arbitrage humain ; conserver les arbitrages motivés.
- Respecter les exclusions, verrous et exigences de sécurité. Une modification de donnée utile marque l’avis à réexaminer sans effacer le choix humain.
- **Recette :** critères complémentaires portés par des références distinctes ne passent pas une conjonction ; convertir des unités ; traiter une donnée manquante et une contradiction ; corriger une source puis signaler la compatibilité à réexaminer.

### 3. Besoins, dépendances et ensembles

- Modéliser besoins nommés, conditions, quantités, groupes obligatoires de candidats, appartenances réutilisables et affectations. Une relation `REQUIRES` peut servir à plusieurs besoins sans dupliquer son identité.
- Déplier les ensembles imbriqués selon une configuration choisie et empêcher les cycles. Distinguer quantité incluse, besoin d’utilisation, accessoire facultatif et capacité de transport.
- Résoudre récursivement les besoins, détecter les boucles, essayer les candidats alternatifs et expliquer les besoins couverts, partiels, manquants, à préciser ou en conflit.
- Mutualiser une ressource seulement sur demande explicite, avec périmètre, mode, capacité documentée et affectations indivisibles. Ne pas additionner des modes exclusifs.
- **Recette :** un accessoire effectivement fourni couvre le besoin sans doublon ; un équipement partagé couvre deux besoins seulement dans sa capacité ; un cycle indirect échoue proprement ; une caisse incluse n’est comptée qu’une fois.

### 4. Profils physiques, configurations et pesées

- Persister les profils nommés d’usage et de transport, cotes partielles, orientation, compartiments, dimensions utiles, contenu et sources ; garder les unités canoniques mm/kg et calculer le volume en m³.
- Conserver une seule source pour le poids net et les mesures existantes. Décrire limite de charge utile et limite de poids brut séparément.
- Définir des configurations de chargement versionnées, références et quantités, compartiments, accessoires par colis ou unité, variantes partielles autorisées et statut de confirmation.
- Rattacher la tare et les pesées à la configuration et à son profil exact. Après changement, conserver la preuve ancienne et ne réutiliser que les mesures applicables. Signaler les contradictions et les limites non vérifiables.
- **Recette :** reproduire M et P : 44 kg nets, 7 kg d’accessoires, 30 kg de tare, 81 kg calculés et 81,4 kg retenus ; bloquer M mesuré à 47,4 kg sous une limite de 47,2 kg ; préserver les résultats connus lorsque le poids d’une protection manque.

### 5. Calcul simple et comparaison multiréférence

- Dans la fiche, comparer les configurations admissibles et la préférence sans changer durablement l’article. Calculer les colis entiers et partiels, contenus, accessoires, poids et volumes ; ne jamais proratiser une pesée pleine.
- Pour une demande multiréférence, couvrir exactement les quantités avec des colis mixtes explicites. Appliquer plafonds, quantités imposées, exclusions, disponibilités hypothétiques et contraintes communes.
- Explorer hors du rendu interactif, permettre l’annulation et distinguer recherche complète, interrompue, données insuffisantes et impossibilité démontrée. Comparer les solutions sur les valeurs non arrondies et conserver les compromis non dominés.
- **Recette :** pour 3 A et 2 B retrouver les cinq scénarios documentés ; poids minimal 62 kg, volume minimal 0,580 m³ avec M + A1 + B1, nombre minimal deux colis et 81,4 kg avec M + P. Avec une caisse mixte ou des plafonds incompatibles, ne pas annoncer une impossibilité avant recherche complète.

### 6. Intégration UI, recherche et fiche produit

- Ajouter les parcours Compatibilités, Besoins/Composition et Logistique sans déplacer les accès existants. Les brouillons sont annulables et enregistrés par révision avec contrôle concurrentiel.
- Montrer le chemin des dépendances, les données retenues, alertes, exclusions et sources. Conserver les notes privées et les hypothèses de simulation hors des sorties publiques.
- Étendre les filtres et l’aperçu de fiche/PDF aux associations admissibles, capacités et compatibilités publiables, en FR/EN. Contrôler les deux extrémités, droits, validation et révisions ; proposer repli confirmé ou mode strict.
- **Recette :** rechercher une relation par code historique/SKU/nom, éditer depuis chaque extrémité, rouvrir en anglais, comparer calcul, indicateurs et PDF ; l’archivage d’une cible bloque sa publication mais conserve la lecture interne annotée.

### 7. Recette finale — terminée

- Rejouer tests métier, migrations depuis le schéma 11, compilation et parcours Electron existants et nouveaux. Tester les recettes d’unités, compatibilité, besoins, chargement homogène, mixte, calcul simple et comparaison avancée.
- Contrôler concurrence, rollback, profils incomplets, catalogues isolés, calcul annulé, recherche partielle et absence de révision parasite.
- Documenter les systèmes testés, les validations et limites. Les étapes 1 à 6 sont couvertes par les tests métier, les tests de migration, les parcours Electron et les contrôles PDF listés ci-dessus.

## Hors périmètre

Listes réutilisables, simulations nommées persistantes, plans confirmés de colisage et documents logistiques coordonnés restent en V2 selon [les principes de colisage](colisage.md). Le calcul 0.7 reste une simulation liée à l’article courant ou à une demande temporaire.
