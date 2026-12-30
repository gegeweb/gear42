# Ensembles, kits et nomenclatures de composition · Gear42 0.4

## Décisions acquises

Un ensemble est un article autonome. La relation COMPOSED_OF possède une lecture inverse. Les ensembles peuvent être imbriqués sans cycle. Le poids calculé peut être surchargé. La [demande logistique](calculateur.md) peut transporter un ensemble constitué ou répartir ses composants. La [valeur unitaire](fiche-logistique.md) est facultative, en EUR par défaut. Un immatériel ne génère ni poids ni colis.

## Douze principes validés

### Définir le contenu

1. **Nature et usage.** Conserver la nature Ensemble. Proposer les usages « Ensemble constitué » pour un assemblage habituellement manipulé en bloc et « Kit » pour un regroupement habituellement préparé par composants. Ce choix initialise le mode de préparation sans imposer le conditionnement. Une liste ponctuelle reste une liste de matériel.
2. **Nomenclature versionnée.** Nommer chaque composition et désigner une configuration par défaut. Chaque révision confirmée conserve les lignes et les révisions des sous-ensembles utilisés. Signaler une nouvelle révision disponible, prévisualiser son impact et créer un brouillon avant adoption. Une simulation enregistrée garde ses références et ses résultats.
3. **Lignes distinctes.** Donner à chaque ligne un UUID, un repère, une rubrique, une position, une référence, une quantité entière positive par parent, un rôle et une note facultative. Autoriser la même référence à plusieurs emplacements. Distinguer les lignes de nomenclature du lien article à article unique proposé dans l’architecture. La lecture inverse « Fait partie de » détaille les lignes et quantités par configuration.
4. **Options et choix.** Inclure les lignes fixes et les options activées. Pour chaque groupe de substitution, sélectionner exactement une solution autorisée, éventuellement un sous-ensemble. Un choix obligatoire non résolu laisse les totaux incomplets. Une alternative commerciale ou un accessoire recommandé ne modifie jamais implicitement le contenu. Vérifier les [dépendances](dependances.md) et les [compatibilités](compatibilites.md) après chaque choix.

### Déplier et contrôler

5. **Imbrication.** Refuser un cycle direct ou indirect, y compris via une option inactive, en présentant le chemin. Détecter la répétition sur la branche en cours. Un même sous-ensemble présent dans deux branches indépendantes reste valide et contribue deux fois.
6. **Restitution.** Proposer une vue hiérarchique, une vue consolidée par référence et configuration compatible et une vue inverse des utilisations. Multiplier les quantités le long de chaque chemin puis sommer les contributions. Conserver les chemins, les destinations et les différences de configuration. Un regroupement d’affichage ne mutualise aucune unité.
7. **Périmètre de calcul.** Pour chaque grandeur et chaque branche, prendre le montant retenu du sous-ensemble ou celui de ses descendants, une seule fois. Utiliser les quantités de la configuration active. Afficher les sous-totaux connus, les données manquantes et les exclusions justifiées. Distinguer valeur nulle, inconnue et sans objet.

### Calculer les poids et les valeurs

8. **Poids.** Additionner les masses des composants physiques inclus. Séparer contenu hors tare, masse de l’ensemble constitué et poids brut transporté. Une valise fournie qui sert de colis contribue une seule fois à ce dernier, même si elle apparaît dans la composition et le [chargement](chargements.md). Une caisse externe supplémentaire intervient uniquement au transport. Déterminer le volume à partir des profils ou colis réels.
9. **Valorisation.** Proposer une valeur indicative calculée par somme des quantités multipliées par les valeurs unitaires retenues, licences et conditionnements inclus dans le kit compris. Montrer séparément les éléments physiques et immatériels. Conserver les sous-totaux par devise, sans conversion implicite. Ne pas qualifier automatiquement ce résultat de valeur douanière, de prix de vente ou de coût d’achat.
10. **Surcharges indépendantes.** Autoriser séparément le poids propre et la valeur globale du kit à déroger au calcul avec motif, source éventuelle et historique. Préciser le périmètre et la devise. Conserver les résultats calculés et signaler les dérogations à confirmer après évolution des entrées selon les [règles de calcul](calculs.md). Une pesée du colis reste attachée au chargement. Aucune ventilation automatique d’une dérogation sur les composants.

### Exploiter la nomenclature

11. **Préparation.** Prévisualiser le passage du bloc aux composants avec les écarts de poids et de valeur. Rapprocher les accessoires inclus et les besoins déjà couverts. Conserver les licences sur la liste fonctionnelle. Distinguer toute unité demandée en supplément. Signaler ce qui ne peut être ventilé avant de confirmer le plan.
12. **Interface et impact.** Dans Associations, afficher configuration, révision, quantité simulée, contenu repliable et synthèse. Permettre l’ajout, la duplication, le déplacement, le remplacement et le retrait des lignes. Avant confirmation, montrer les ensembles parents et simulations concernés. Historiser la modification et rouvrir pour vérification les fiches validées significativement modifiées.

## Recette fictive

Un module stéréo contient deux microphones de 0,350 kg à 180 EUR chacun et une barre de 0,100 kg à 40 EUR. Un kit contient deux modules, une valise de 1,400 kg à 120 EUR et une licence de 90 EUR.

| Niveau | Masse physique | Valeur indicative |
|---|---:|---:|
| Un module | 0,800 kg | 400 EUR |
| Deux modules | 1,600 kg | 800 EUR |
| Kit avec valise et licence | 3,000 kg | 1 010 EUR |
| Trois kits | 9,000 kg | 3 030 EUR |

Vérifier que trois kits donnent douze microphones, six barres, trois valises et trois licences. Pour un kit, si la valise sert de colis, le brut calculé reste 3 kg. Si la licence est sans valeur connue, afficher 920 EUR connus et une valeur manquante. Si elle vaut 90 USD, afficher 920 EUR et 90 USD. Si la valeur globale est fixée à 950 EUR, conserver l’écart de −60 EUR sans modifier les composants. Tester aussi le refus d’un cycle et le partage d’une définition de module entre deux branches.
