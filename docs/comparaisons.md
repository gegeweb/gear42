# Opérateurs de comparaison et tolérances · Gear42 0.3

## Neuf principes validés

1. Configurer par propriété les six formes de saisie numérique du tableau ci-dessous.
2. Prendre en charge les opérateurs =, ≈, <, ≤, > et ≥.
3. Autoriser les bornes inclusives ou exclusives, inclusives par défaut.
4. Gérer les tolérances absolues et relatives, symétriques et asymétriques.
5. Conserver les valeurs nominales, les écarts et les unités d’origine.
6. Calculer les bornes normalisées sans arrondi intermédiaire d’affichage.
7. Adapter les opérateurs de recherche aux plages et aux tolérances.
8. Conserver les marges de recherche indépendamment des caractéristiques enregistrées.
9. Préserver opérateurs et tolérances dans les KPI, champs dynamiques et publications.

Les modalités détaillées ci-dessous restent des propositions lorsqu’elles dépassent ces principes.

## Trois usages distincts

La fiche conserve ce qu’indique la source. Le dictionnaire précise les formes de saisie autorisées et les contraintes de cohérence. Un filtre exprime ce que recherche l’utilisateur sans modifier la fiche. Une tolérance choisie pour une recherche ne devient jamais une caractéristique du produit.

## Saisie numérique

| Forme | Exemple | Interprétation proposée |
|---|---|---|
| Valeur déclarée | 8 Ω | Comparaison ponctuelle de la valeur annoncée, sans présumer une précision physique infinie |
| Approximation | ≈ 12 kg | Valeur indicative sans intervalle implicite |
| Seuil strict | < 1 % ou > 90 dB | Borne exclue |
| Seuil inclusif | ≤ 100 W ou ≥ 95 | Borne incluse |
| Plage | 60 Hz à 20 kHz | Bornes incluses par défaut, réglables séparément |
| Nominale avec tolérance | 230 V ± 10 % | Nominale et écarts conservés, intervalle dérivé inclusif |

Afficher une valeur déclarée sans signe égal. Réserver « différent de » aux filtres. Proposer « renseigné », « non renseigné » et « sans objet » comme filtres distincts. Aucune valeur absente ne satisfait automatiquement une comparaison numérique, même « différent de ».

Pour les plages, une seule borne connue se saisit comme seuil explicite. Après conversion, refuser une borne basse supérieure à la borne haute. Si les bornes sont égales, seul l’intervalle fermé contient une valeur. Pour les entiers, refuser également les intervalles ne contenant aucun entier, par exemple 2 < x < 3.

## Tolérances

Conserver la valeur nominale N et deux écarts positifs ou nuls, inférieur et supérieur. En mode symétrique, saisir un seul écart. En mode asymétrique, présenter deux champs déjà précédés des signes − et +. Ne pas confondre écart nul et champ vide.

| Mode | Exemple fictif | Intervalle obtenu |
|---|---|---|
| Absolu symétrique | 500 mm ± 2 mm | 498 à 502 mm |
| Absolu asymétrique | 500 mm −1 mm / +3 mm | 499 à 503 mm |
| Relatif symétrique | 230 V ± 10 % | 207 à 253 V |
| Relatif asymétrique | 230 V −10 % / +5 % | 207 à 241,5 V |

Pour un écart absolu, soustraire l’écart inférieur et ajouter l’écart supérieur. Pour chaque pourcentage p, calculer l’écart par |N| × p / 100 avant de déterminer les bornes. Rendre les pourcentages indisponibles pour une nominale nulle, les échelles logarithmiques et les températures à origine décalée. Pour une propriété exprimée en pourcentage, distinguer points de pourcentage et variation relative.

Convertir une tolérance absolue comme un écart. Ainsi 20 °C ± 2 °C devient 68 °F ± 3,6 °F. Pour les conversions spécialisées, exiger une règle explicite qui conserve le sens des bornes. Ne jamais arrondir avant comparaison ni tronquer silencieusement une tolérance qui dépasse une limite de validation.

## Recherche

Proposer des libellés qui précisent la question posée. Comparer les données normalisées de la même grandeur et respecter chaque borne exclue.

| Critère | Exemple | Résultat |
|---|---|---|
| Nominale égale à | 230 V sur 230 V ± 10 % | Oui |
| Contient une valeur | 240 V sur 230 V ± 10 % | Oui |
| Couvre toute la plage demandée | 100 Hz à 18 kHz sur la bande de la X8 | Oui |
| Est entièrement compris dans | 230 V ± 10 % dans 220 à 240 V | Non |
| Chevauche la plage demandée | 230 V ± 10 % avec 220 à 240 V | Oui |
| Contient une borne exclue | 1 % sur une indication < 1 % | Non |

Pour un filtre de seuil simple sur une mesure tolérancée, proposer par défaut une réponse certaine sur tout l’intervalle. Si une partie seulement satisfait le critère, distinguer une correspondance possible. Pour une approximation sans écart documenté, signaler « Indéterminé » pour une recherche exigeant une garantie. Un filtre explicite sur la valeur annoncée reste possible.

## Affichage et usages dérivés

La consultation, les KPI, les champs dynamiques et les publications conservent les qualificatifs, opérateurs et tolérances de la source. Une formule demandant une valeur ponctuelle doit préciser quelle composante utiliser si plusieurs sont possibles. Ne jamais transformer automatiquement un seuil en valeur exacte ni déduire une tolérance du nombre de décimales.

## Recette proposée

- Vérifier les quatre intervalles du tableau et l’aller-retour de température sans décalage appliqué à l’écart.
- Vérifier les égalités sur seuil strict et inclusif, ainsi que deux plages ne partageant qu’une extrémité exclue.
- Vérifier que 60 Hz à 20 kHz couvre 100 Hz à 18 kHz mais ne couvre pas 40 Hz à 18 kHz.
- Distinguer une tolérance de zéro, une valeur absente, une approximation et une valeur déclarée.
- Rechercher une valeur normalisée avant et après changement de langue et d’unité d’affichage.
