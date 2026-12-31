# Gear42 — Associations et calculateur logistique

**Répartition validée.** Les numéros ci-dessous identifient les sujets de conception. Les livraisons traversent certains lots.

- **0.6.0** — Socle et liens des lots 1 à 3, accessoires du lot 5, conditionnements et flight-cases des lots 6 et 7. Gérer dès cette étape les caisses comme articles, les liens réciproques, la capacité et la préférence. Les rendre recherchables et publiables sur la fiche du lot 10.
- **0.7.0** — Compatibilités du lot 4, besoins partagés et ensembles du lot 5, profils avancés, configurations mixtes et pesées des lots 6 et 7, calculs et recette des lots 8 à 10. Réutiliser les liens et capacités de la 0.6.0.
- **V2 envisagée** — Bibliothèque et documents logistiques.

## Résultat attendu

Depuis une référence d’enceinte, retrouver ses accessoires et ses caisses, expliquer une compatibilité à partir des propriétés techniques, comparer le transport de sept ou huit unités puis réutiliser les données retenues dans une fiche produit FR/EN. Depuis la caisse, retrouver les mêmes liens et chargements. Après réouverture, retrouver les décisions, leurs sources et leur historique.

Gear42 gère des références de catalogue. Un nombre de caisses disponibles est une hypothèse de simulation. Aucun stock, numéro de série, prêt, réservation ou tournée à gérer.

**Point de départ.** La [0.3.0](technique-0.3.md) fournit le schéma 8, les références stables, la recherche, les propriétés typées, les preuves, le journal et l’aperçu. [Associations](gestion-associations.md) et [Logistique](fiche-logistique.md) partagent encore des exemples de session. Le poids net, les cotes de transport et le motif de répartition sont déjà persistants. Conserver ces données et les fenêtres indépendantes.

## 1. Modèle relationnel et reprise des données existantes

- Cartographier les données déjà persistées, les exemples de session et leurs propriétaires. Décrire le modèle dans un document séparé avant d’écrire le DDL. Partir du schéma effectivement livré au début du chantier, sans réserver de numéro de migration.
- Prévoir un lien identifié par UUID, ses deux références du même catalogue, son type, sa révision et son état. Séparer paramètres métier, libellés FR/EN, préférences par sens, preuves, appartenances et lignes ordonnées. Un inverse est une lecture du lien. Réserver les identités retirées.
- Rattacher profils physiques à l’article, capacité au lien, composition à une configuration versionnée et pesée à une composition précise. Séparer données de référence, calculs dérivés et hypothèses de simulation. Réutiliser les identités du dictionnaire pour les champs publiables.
- Appliquer le [protocole de migration](modele-0.3.md#4-exploitation-et-recette) sur copie. Pas de transformation automatique des onze liens fictifs de la X8 en données utilisateur. Fournir un jeu de démonstration isolé avec de vrais articles locaux.
- **Recette** — Créer un catalogue neuf et migrer deux bases fictives de la version précédente, dont une sans mesures. Comparer UUID, articles, poids, dimensions, propriétés, preuves, documents et journaux. Rouvrir deux fois sans révision parasite. Tester sauvegarde, interruption et refus d’une base future.

## 2. Liens persistants et édition commune

Dépend du lot 1. Appliquer les [huit types](associations.md) et le [cycle de vie](gestion-associations.md).

| Relation stockée | Lecture et contrainte principale |
|---|---|
| `PACKAGED_IN` | Matériel vers conditionnement, capacité entière positive par paire. |
| `HAS_ACCESSORY` | Article vers accessoire, sans inclusion automatique. |
| `REQUIRES` | Article vers candidat répondant à un besoin. |
| `COMPATIBLE_WITH` | Paire symétrique unique, avis contextualisés. |
| `COMPOSED_OF` | Ensemble vers composant, pas de cycle. |
| `VARIANT_OF` | Déclinaison vers parent unique, pas de cycle. |
| `ALTERNATIVE_TO` | Paire symétrique unique, usage à préciser. |
| `REPLACES` | Successeur vers prédécesseur, pas de cycle. |

- Reprendre les six groupes, les filtres par type, sens et état, la recherche par code actuel ou ancien, SKU, nom et modèle. Masquer les archives par défaut. Préserver la sélection et le brouillon lors d’une consultation liée.
- Refuser auto-lien, doublon actif et cible d’un autre catalogue. Autoriser des rôles différents pour une même paire. Conserver l’UUID lors d’un changement de paramètres. Un changement de cible ou de type retire l’ancien lien et en crée un nouveau.
- Un seul brouillon pour les deux onglets. À la confirmation, revérifier toutes les révisions touchées, écrire les deux côtés logiques et leurs impacts dans une transaction, puis notifier les fenêtres. Journal commun par opération, motif de retrait, analyse des usages et restauration sous contraintes actuelles. Appliquer la [grille de validation](identification.md) à chaque fiche.
- **Recette** — Ajouter un câble puis annuler. Enregistrer depuis le matériel et retrouver l’inverse depuis le câble. Refuser un doublon inversé. Modifier depuis deux fenêtres et vérifier le maintien du brouillon perdant sans écriture partielle.

## 3. Variantes, alternatives et remplacements

Dépend du lot 2. Suivre les [règles de gamme](variantes.md).

- Distinguer une nouvelle référence d’un ancien code ou SKU. Construire la matrice de variantes sur des axes du dictionnaire, comparer les propriétés et repérer les combinaisons manquantes ou ambiguës. Conserver l’héritage technique par famille principale uniquement.
- Comparer une alternative pour un usage donné. Montrer les chaînes de succession, embranchements, références archivées et conséquences d’une substitution sur besoins, kits et conditionnements. Laisser la décision à l’utilisateur.
- **Recette** — Comparer deux déclinaisons, refuser un second parent et un remplacement cyclique. Archiver le prédécesseur et vérifier que l’ancien ensemble reste lisible et inchangé.

## 4. Compatibilités et enrichissement assisté

Dépend du lot 2 et du moteur de propriétés 0.3. Appliquer les [règles de compatibilité](compatibilites.md).

- Tester deux références sans les lier. Décrire domaine, usage, mode, conditions, déclaration sourcée et critères réutilisables par UUID. Comparer unités normalisées, bornes, options et propriétés composées sur une même occurrence. Distinguer absence, zéro et faux.
- Expliquer les cinq conclusions possibles avec les valeurs retenues, les sources et les critères décisifs. Séparer déclaration, calcul et arbitrage humain. Ne jamais déduire une compatibilité d’une simple cooccurrence dans une liste.
- Pour chaque entrée manquante, proposer d’ouvrir la propriété concernée et de rechercher des références comparables. Une suggestion reste une proposition avec origine, valeur actuelle et valeur proposée. Respecter les verrous et la validation humaine des données de sécurité. Réévaluer les usages touchés après modification.
- **Recette** — Deux connecteurs répondant séparément à deux critères ne satisfont pas la règle conjointe. Tester conversion d’unité, donnée absente, exclusion contradictoire et correction sourcée. Vérifier la réévaluation sans écrasement du choix humain.

## 5. Besoins, accessoires et ensembles

Les accessoires dépendent du lot 2. Les besoins et ensembles s’appuient aussi sur le lot 4. Réutiliser les [dépendances](dependances.md) et les [ensembles](ensembles.md).

- Modéliser besoins nommés, candidats, groupes alternatifs et quantités. Distinguer besoin d’utilisation, composant fourni, accessoire facultatif et capacité de transport. Autoriser l’appartenance d’un candidat à plusieurs groupes sans dupliquer le lien.
- Résoudre les besoins indirects, détecter les boucles et expliquer les manques. Ressource dédiée par défaut. Pour un partage explicite, contrôler périmètre, capacités documentées, modes et affectations indivisibles. Soumettre les ajouts avant modification de la demande.
- Versionner la composition et ses variantes. Déplier les ensembles imbriqués selon la configuration choisie. Calculer poids et valeur indépendamment, avec surcharges motivées et réexamen. Compter une branche ou ses descendants une fois. Distinguer transport constitué et réparti. Une licence peut avoir une valeur sans poids physique.
- **Recette** — Un accessoire fourni satisfait un besoin sans ajout. Deux besoins se partagent un appareil seulement si sa capacité le permet. Refuser le cycle indirect d’un kit et vérifier qu’une caisse incluse ne contribue qu’une fois au brut.

## 6. Profils physiques et données logistiques

Dépend du lot 1, intégration avec le lot 5. Suivre [Logistique](logistique.md) et la [fiche logistique](fiche-logistique.md).

- Profils nommés d’utilisation et de transport avec défaut par contexte. Identifier largeur, hauteur, profondeur, orientation, cotes extérieures et espace utile. Stocker les longueurs en mm, masses en kg, calculer le volume extérieur en m³. Présenter les flight-cases en cm. Préserver les valeurs partielles, inconnues ou sans objet.
- Conserver une seule saisie du poids net et des dimensions existantes. Utiliser les mêmes données dans Technique, Logistique, recherche et aperçu. Appliquer sources, verrous, traductions et historique.
- Persister valeur, devise, origine et classement douanier selon la nature et l’usage. Ne pas additionner des devises différentes. Aucune conversion monétaire implicite ni production de carnet ATA.
- **Recette** — Changer le profil par défaut, effacer une cote et conserver les résultats indépendants du volume. Vérifier la dispense physique d’une licence et l’absence de double saisie du poids.

## 7. Conditionnements, chargements et pesées

La capacité dépend du lot 2. Les chargements complets dépendent aussi des lots 5 et 6. Suivre les [chargements validés](chargements.md).

- Définir les configurations depuis la caisse et les consulter depuis le matériel. Distinguer capacité individuelle, quantités réellement chargées, compartiments, accessoires par unité ou par colis, limites de charge et préférence principale. Un chargement mixte exige une configuration explicite.
- Conserver séparément tare, contenu, brut calculé, pesée et brut retenu. Priorité à la mesure applicable à la composition exacte. Conserver une ancienne pesée comme preuve après changement de contenu. Bloquer les dépassements connus et signaler les limites non vérifiables.
- **Recette** — Pour les deux chargements fictifs M et P, retrouver 44 kg nets, 7 kg d’accessoires, 30 kg de tare, 81 kg calculés et 81,4 kg retenus. Une limite de 47,2 kg exclut M mesuré à 47,4 kg. Sans poids de protection, garder la mesure de M et indiquer le brut de P inconnu.

## 8. Calculateur simple dans la fiche

Dépend du lot 7. Conserver le calcul en consultation et l’actualisation depuis le brouillon. Proposer quantité, conditionnement principal, alternatives et détails par colis. Pour une capacité homogène, arrondir le nombre de colis au supérieur. Distinguer reste réel et places vides. Ne jamais extrapoler une pesée complète à une caisse partielle.

| Cas X8 et FLY de référence | Colis | Net | Brut retenu | Volume |
|---|---|---:|---|---:|
| 8 enceintes | 4 pleins | 96 kg | 226 kg | 0,9216 m³ |
| 7 enceintes, même caisse finale | 3 pleins et 1 partiel | 84 kg | 169,5 kg connus, dernier colis à déterminer | 0,9216 m³ |

**Recette** — Rejouer les deux cas, modifier la capacité puis annuler. Conserver 56,5 kg comme pesée complète. Ne pas prendre la différence de 32,5 kg pour une tare. L’ordre des trois cotes du FLY reste à confirmer avant publication. Le volume seul ne démontre pas qu’un objet entre dans une caisse.

## 9. Comparaison multiréférence

Dépend des lots 4 à 8. Ouvrir le [calculateur avancé](calculateur.md) depuis la fiche avec retour sans perte du brouillon. Conserver cette simulation temporaire jusqu’à la livraison de la bibliothèque.

- Construire une demande explicite, avec protections, accessoires confirmés et mode des ensembles. Conserver l’origine de chaque ligne. Former un scénario principal si les préférences le permettent.
- Couvrir exactement les quantités par des nombres entiers de colis autorisés. Décompter ensemble toutes les lignes d’une caisse mixte. Gérer exclusions, quantités imposées, disponibilité commune aux configurations d’un modèle et plafonds globaux.
- Explorer sans bloquer l’interface, permettre l’annulation et indiquer la couverture de la recherche. Comparer poids brut, volume et nombre de colis, second critère, ex æquo et extrêmes sur données non arrondies. Montrer les motifs de rejet et les résultats incomplets. Permettre de fixer des colis puis de recalculer le reliquat.

**Recette** — Pour 3 A et 2 B, retrouver les cinq solutions du [jeu de référence](calculateur.md#recette-fictive-multiréférence).

| Objectif | Solution | Colis | Brut | Volume |
|---|---|---:|---:|---:|
| Poids minimal | 3 A1 + 2 B1 | 5 | 62 kg | 0,680 m³ |
| Volume minimal | M + A1 + B1 | 3 | 70,4 kg | 0,580 m³ |
| Nombre minimal | M + P | 2 | 81,4 kg | 0,640 m³ |

Limiter à une caisse mixte et écarter M + P ainsi que 2 P + A1. Avec 65 kg et 0,600 m³ simultanément, conclure à l’impossibilité uniquement après exploration complète. Une interruption ou des données insuffisantes ont leur propre état.

## 10. Recherche, fiche produit et recette finale

Dépend des lots précédents. Étendre les échanges et le modèle PDF de la fiche individuelle aux relations validées.

- Combiner les filtres 0.3 avec type et sens du lien, référence liée, compatibilité contextualisée, capacité, masse et volume connus. Expliquer le résultat et rejoindre la source. Une recherche par nom ou ancien code doit retrouver la même référence.
- Produire un aperçu de fiche avec identité, description, caractéristiques, accessoires, compatibilités et conditionnement principal. Liens internes par défaut, autorisation et ordre par sens. Vérifier les deux fiches, les révisions, les champs requis, les droits et les traductions des seuls contenus publiés. Distinguer brouillon interne, repli confirmé et mode strict. Exclure notes privées et hypothèses de simulation du rendu public.
- Décrire les champs échangeables, UUID, codes de rapprochement, unités, langues et identités de lignes. Prévoir un exemple tabulaire fictif de deux articles, une propriété multiple et un lien. Définir comment signaler une cible introuvable. L’aperçu et les futurs exports doivent lire les mêmes valeurs retenues.
- **Recette** — Enrichir un article, le lier, calculer, enregistrer et rouvrir en anglais. Comparer recherche, KPI, calcul et aperçu. Archiver la cible, contrôler le blocage de la relation publique et conserver la lecture interne annotée.

## Contrôles de livraison

- [ ] Pour chaque lot, exécuter les tests ciblés, compléter les essais SQLite sur disque et actualiser la documentation. Centraliser les calculs dans les services métier. Le rendu ne manipule ni SQL ni fichiers.
- [ ] Vérifier les migrations depuis la version précédente et les anciennes entrées encore prises en charge, le refus d’un schéma futur, l’intégrité après interruption, l’isolation des catalogues et la conservation des données après redémarrage.
- [ ] Tester concurrence, verrou SQLite, annulation et restauration après changement d’une dépendance. Aucun enregistrement partiel. Une opération commune reçoit un identifiant partagé entre les fiches touchées.
- [ ] Rejouer les quatre parcours Electron 0.3 et ajouter un parcours Associations–Logistique FR/EN sur profil temporaire. Vérifier aussi les deux jeux de calcul et une recherche interrompue.
- [ ] Exécuter `npm test` et `npm run build`. Consigner environnement, résultats, temps du calculateur sur jeux reproductibles et écarts avant de déclarer le jalon atteint.

## Lot différé · V2 envisagée · Bibliothèque et documents logistiques

Conserver les décisions de [colisage](colisage.md). Enregistrer des listes nommées avec rubriques et destinations, des simulations liées à une révision et des plans identifiés par colis, avec états brouillon, confirmé et remplacé. Prévisualiser les écarts avant actualisation. Réutiliser le moteur PDF pour préparation, bordereau, fiches et étiquettes. Rejouer M + P à 81,4 kg, puis M repesé à 48 kg donnant 82 kg, sans modifier l’ancien plan. Le retour aux articles doit conserver les filtres et les brouillons.
