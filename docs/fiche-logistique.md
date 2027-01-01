# Fiche article · Organisation visuelle de Logistique

## Périmètre

La [navigation générale](navigation-logistique.md) est validée. La demande ajoute un socle commun à toute référence, y compris les matériels, accessoires, ensembles et conditionnements. Il comprend le code article, la marque, le SKU fabricant, la désignation courte, les trois cotes, le poids, le pays d’origine et le classement douanier. Les huit principes ci-dessous sont validés.

## Huit principes validés

1. **Une saisie par donnée.** [Identification](identification.md) porte le code article (SKU interne), la marque, le SKU fabricant principal et la désignation courte obligatoire dans la langue du catalogue, avec traductions et repli existants. La référence interne séquentielle immuable reste distincte. Préserver le titre automatique, les alias et l’historique des SKU. Logistique rappelle ces données et propose un lien vers leur édition. Ne pas recopier la description courte de Présentation.
2. **Marque et SKU.** À la validation, demander une marque fabricant réelle avec son SKU, ou le statut Générique/Fabrication interne avec le mot-clé correspondant. Le SKU reste facultatif pour ces deux statuts. Distinguer « Inconnu » et « Sans objet » pendant la constitution. Ne jamais inventer de marque ou de SKU, déduire un mot-clé d’une absence ou remplacer le SKU fabricant par le code interne. Une fabrication interne peut avoir sa propre marque et une vraie référence. Garder les anciennes fiches consultables et signaler les éléments à revoir.
3. **Socle physique indépendant des familles.** Rendre largeur, hauteur, profondeur et poids propre accessibles même si la famille ne définit aucune propriété technique. Demander les trois cotes du profil de transport par défaut en mm et le poids en kg avant validation d’un article physique. Pour une caisse, prendre les cotes extérieures fermées et la tare. Pour un ensemble sans enveloppe commune, proposer « Réparti entre plusieurs colis » avec justification, calcul du poids selon la composition et volumes tirés du plan. Une donnée absente ne vaut jamais zéro.
4. **Pays et territoires.** Renseigner dans Logistique le pays d’origine non préférentielle documenté. Prévoir un référentiel avec identifiant stable, ISO 3166-1 alpha-2 et alpha-3, noms FR/EN, dates de validité et recherche par nom ou code. Afficher France, autre UE ou hors UE et un indicateur séparé de particularité territoriale. Distinguer territoire douanier et fiscalité. Ne déduire ni origine ni préférence tarifaire du fournisseur, de la marque, du pays d’expédition ou de la fabrication interne. Une origine variable doit être confirmée pour la simulation concernée.
5. **Classement douanier.** Enregistrer le code en texte, zéros initiaux conservés, avec nomenclature, édition, territoire, dates, source et état de vérification. Proposer SH à 6 chiffres, NC à 8 et TARIC à 10. Vérifier la cohérence des préfixes à édition comparable. Un format correct ne confirme pas le classement. Garder les anciennes versions pour les simulations enregistrées.
6. **Contrôles par usage.** Conserver les contraintes actuelles d’enregistrement des brouillons. Montrer séparément les manques d’identité, de calcul et de douane. Un volume extérieur connu reste calculable même si une masse manque. Appliquer les [contrôles de chargement](chargements.md). Une simulation ordinaire reste accessible sans code SH. Pour un document demandant origine et classement, vérifier les lignes concernées selon le trajet, la date et la nomenclature demandée. Signaler les données internes manquantes et bloquer la sortie publique concernée conformément aux règles existantes.
7. **Lecture et édition.** Afficher un rappel d’identité compact et les indicateurs du profil retenu. Reprendre les groupes repliables de Technique. Ouvrir par défaut les caractéristiques physiques et le calcul simple en consultation si renseignés. En édition, déplier aussi les groupes obligatoires incomplets. Masquer les sections vides en consultation sans masquer les alertes. Garder calcul avancé et historique accessibles. Éviter les tableaux larges en empilant les champs sur fenêtre étroite.
8. **Réutilisation.** Dans le calculateur, retrouver les articles par code, désignation, marque et SKU. Distinguer le net de la demande du brut des colis et les cotes propres de celles du transport conditionné. Conserver origine et classement par ligne et révision, y compris si plusieurs origines imposent de scinder une quantité. Ne pas donner automatiquement au contenu le code douanier du contenant. Historiser les changements et proposer le retour à « À vérifier » pour une modification significative de l’origine ou du classement.

## Portée V1

Pays de marque, fabrications déclarées multiples et origines douanières documentées sont distincts. Les preuves et le SH sont communs, les compléments NC et TARIC sont territoriaux. La validation humaine reste requise. Chaque appartenance dispose d’une seule valeur de référence facultative dans **Origine et douane**, avec montant exact, devise ISO 4217 initialisée depuis le catalogue, nature, date, source facultative, historique et visibilité. Ne pas convertir à un changement de devise ni additionner des devises différentes. Voir [le modèle V1](architecture-referentiel-commun.md#origine-conformité-et-valeur).

## Ordre des rubriques de la modale

- Rappel d’identité, accès à Identification et indicateurs de complétude par usage.
- Synthèse du profil actif avec L × H × P, poids net ou tare et volume.
- Rappel des mesures saisies dans Technique, avec dimensions en utilisation uniquement si différentes.
- Intérieur et compartiments pour les conditionnements.
- Conditionnements et chargements avec étoile du principal, sens inverse pour une caisse.
- Poids et volumes de transport avec détail du brut retenu.
- Calculateur simple avec quantité, comparaison, minimum et maximum par critère, lien vers le calculateur avancé.
- Origine et douane avec valeur, devise, source, vérification et historique.

## Contrôles de maquette à prévoir

- X8 sans SKU fabricant fourni, sans origine ni code douanier confirmés. Ne rien inférer du modèle. Pour huit X8, conserver 4 colis, 96 kg nets, 226 kg bruts et 0,9216 m³.
- Générique sans marque, fabrication interne avec marque et article standard sans SKU. Vérifier les motifs indépendants et les mots-clés inchangés.
- Rechercher France par FR et FRA. Contrôler une origine variable, une zone particulière et un code commençant par zéro. Une révision historique reste inchangée.
- Vérifier une caisse à vide, un ensemble réparti et un changement de famille. Préserver les données communes.

## Repères officiels

[Origine et provenance](https://www.douane.gouv.fr/lexique/origine-dune-marchandise) · [Nomenclatures tarifaires](https://www.douane.gouv.fr/fiche/espece-tarifaire-des-marchandises) · [Champ territorial des règles de l’Union](https://taxation-customs.ec.europa.eu/taxation/vat/vat-directive/how-does-vat-work/territorial-scope_en)

## Maquette Electron 0.2

Identification propose Matériel, Accessoire, Conditionnement, Ensemble et Immatériel. Une licence logicielle peut être liée à un article depuis Logistique ou Associations. Le lien est visible sur la fiche du matériel. La licence conserve sa valeur, sans poids, dimensions, calcul de colis ni transmission de mesures à Présentation. Les anciennes données physiques sont masquées pour permettre un retour à la nature initiale. Un support physique éventuel relève d’une autre référence. Les associations multiples restent à développer.

Le passage explicite au statut Validé contrôle la marque et le SKU. Inconnu reste à compléter. Une dispense de marque/SKU n’est admise que pour Générique ou Fabrication interne avec le mot-clé correspondant. Les anciennes fiches déjà validées restent lisibles; une nouvelle validation leur applique la règle courante. Pour le matériel, renseigner aussi les cotes et le poids. Les ensembles répartis et les immatériels sont dispensés de l’enveloppe physique unique.

Valeur unitaire indicative facultative, EUR par défaut, deux décimales dans la démo. Elle ne contient pas de quantité ni de total intrinsèque. Un total théorique reste calculable dans un document multiproduits à partir d’une quantité explicite. Une valeur inconnue reste distincte de zéro. Changer de devise conserve le chiffre saisi, sans conversion. La valeur prépare les documents indicatifs; elle n’est ni tarif ni valeur comptable. Le choix du type de valeur, de la date, de la source et des règles documentaires reste à préciser avant toute édition officielle. La maquette ne produit aucun document douanier.

L’édition des caractéristiques physiques communes (L × H × P en mm et poids net en kg) est désormais placée dans Technique. Logistique en réutilise la synthèse pour les calculs; les dimensions intérieures et utiles propres au conditionnement restent éditables dans cette section. Les dimensions d’un flight-case continuent d’être présentées en cm sans modifier l’unité de stockage.

La X8 propose trois conditionnements, le FLY de référence et deux exemples fictifs Solo et Quad. Choisir le principal par étoile en édition. La comparaison et l’aperçu du plan utilisent une seule référence. Le brut du FLY partiel ou modifié reste inconnu. Les autres conditionnements utilisent des tares fictives. Les listes de pays et devises sont des extraits de démonstration. Le contrôle des codes porte sur la longueur et les chiffres, sans certification du classement. La simulation avancée multiréférence, les historiques douaniers, les mesures versionnées et la persistance du nouveau socle restent à réaliser.
