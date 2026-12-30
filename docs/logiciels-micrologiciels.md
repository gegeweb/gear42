# Logiciels et micrologiciels · Gear42

Les règles des [environnements logiciels](fichiers-techniques.md), des [compatibilités](compatibilites.md), des [dépendances](dependances.md) et de la [médiathèque](medias-documents.md) sont acquises. Les douze principes ci-dessous sont validés.

## Ressources et versions

1. **Trois objets distincts.** Réutiliser le référentiel des logiciels pour le produit et ses éditions. Rattacher les fichiers ou liens de distribution à une version. Créer ou associer une fiche article immatérielle quand un logiciel, une extension ou une licence doit figurer au catalogue comme référence commerciale ou fonctionnelle. Un pilote gratuit peut rester une simple ressource. Plusieurs offres de licence peuvent donner accès au même fichier.

2. **Catégories et cibles.** Distinguer application, éditeur ou télécommande, pilote, utilitaire de maintenance, extension, bibliothèque, gestionnaire de licences et micrologiciel. Préciser le composant visé, par exemple la console, sa carte réseau ou son module radio. Distinguer le système qui exécute l’utilitaire de l’équipement qui reçoit la mise à jour.

3. **Versions et distributions.** Conserver éditeur, édition, indice original, numéro de compilation éventuel, date, canal, notes de version et source. Distinguer les distributions par plateforme, architecture, langue et format. Un fichier republié sous le même indice crée une nouvelle version de ressource. Conserver les anciennes preuves. Comparer les versions structurées selon les règles du référentiel et signaler les indices ambigus.

4. **Compatibilité contextualisée.** Évaluer une opération précise pour une variante matérielle, un composant, une version de départ, un système hôte, une architecture et les logiciels associés. Distinguer installation, fonctionnement, mise à jour et restauration. Réutiliser les quatre résultats de compatibilité et documenter les tests. Une information manquante reste indéterminée si elle conditionne le résultat.

## Dépendances et mise à jour

5. **Prérequis par étape.** Décrire les exigences obligatoires, facultatives, alternatives et les exclusions avec leurs plages de versions. Distinguer les outils temporaires des besoins permanents. Relier les articles requis via Associations. Pour les autres éléments, référencer l’environnement ou la ressource. Détecter les contraintes contradictoires et les cycles bloquant l’ordre des étapes. Une dépendance satisfaite dans un autre environnement ne couvre pas celui étudié.

6. **Transitions autorisées.** Décrire les passages documentés d’une version à une autre, directs ou via des paliers imposés. Distinguer dernière version connue et version recommandée pour une configuration. Justifier et dater la recommandation. En l’absence de chemin établi, afficher « Parcours à confirmer ». Ne présumer ni mise à jour directe ni retour possible. Une transition inverse nécessite sa propre justification.

7. **Procédure versionnée.** Associer à chaque transition une notice source avec ses pages ou un tutoriel horodaté. Structurer les prérequis, sauvegardes, étapes ordonnées, résultats attendus, contrôles après mise à jour et conduite à tenir en cas d’échec selon l’éditeur. Distinguer la restauration des réglages du retour au micrologiciel précédent. Prévoir une liste de contrôle de consultation. Gear42 ne lance aucune installation et ne certifie pas l’état réel d’un appareil.

8. **Impact sur l’environnement.** Comparer les configurations déclarées avant et après chaque palier. Identifier pilotes, extensions, profils DMX, descriptions GDTF, fichiers de projet et licences susceptibles de nécessiter une nouvelle vérification. Expliquer les conflits, dépendances manquantes et incertitudes. N’altérer ni fiche, ni choix de version, ni association lors d’une simulation.

## Licences et diffusion

9. **Offres et droits d’usage.** Décrire par référence de licence l’édition et les fonctions couvertes, la durée, le mode d’attribution, le nombre d’activations et la simultanéité lorsqu’ils sont documentés. Distinguer droit d’utilisation, accès aux mises à jour et maintenance. Une fin de maintenance ne permet pas à elle seule de conclure à l’expiration du droit d’usage. Conserver la source des conditions et signaler les droits à confirmer. Exclure clés, mots de passe et jetons. Aucun suivi de parc ou d’activations individuelles.

10. **Associations et logistique.** Réutiliser les liens existants pour distinguer accessoire optionnel, dépendance obligatoire et licence incluse dans un ensemble. Ne compter une licence incluse qu’une fois pour le besoin qu’elle couvre. Mutualiser uniquement dans les limites documentées. Conserver la valeur de la référence immatérielle sans poids ni colis. Si une clé USB physique est requise, la représenter par un article matériel distinct et vérifier si elle est déjà fournie.

11. **Origine et disponibilité.** Indiquer la page de l’éditeur, le fichier géré ou référencé, les restrictions d’accès et la date du contrôle. Distinguer « Disponible », « Remplacée » et « Retirée » pour une distribution, indépendamment de la compatibilité. Conserver les informations de vérification fournies par l’éditeur et distinguer un contrôle effectué d’une simple déclaration. Une distribution retirée reste dans l’historique, hors des propositions de téléchargement. Aucun lancement automatique.

12. **Présentation et publication.** Regrouper les versions par produit et composant. Filtrer par environnement et usage. Afficher la recommandation motivée, les réserves, les prérequis, la procédure et les licences liées. Distinguer publication d’une référence, partage d’un lien et redistribution d’un fichier. Appliquer les contrôles de langue, droits, visibilité et statut. Conserver les versions citées et réexaminer les usages affectés. Une modification effective du contenu public ramène la fiche validée à « À vérifier ». Un dépôt interne seul conserve le statut.

## Scénarios fictifs pour la maquette 0.2

- Une console en 1.4 nécessite le palier 1.8 avant 2.0. L’utilitaire du palier manque sur l’hôte choisi. Montrer le parcours et son blocage, sans proposer le saut direct. La version 2.1 vise une autre révision matérielle.
- Une extension fonctionne sous 1.8 mais sa compatibilité avec 2.0 reste inconnue. Signaler l’incertitude avant le changement sans modifier les associations.
- Une licence autorise trois activations mais un seul usage simultané. Pour deux usages concurrents, signaler un besoin non couvert. Vérifier séparément la présence de la clé physique incluse.
- Deux offres partagent le même installateur. Le lien public de l’éditeur est autorisé, la redistribution du fichier ne l’est pas. Conserver les deux offres et une seule ressource.

La maquette 0.2 utilisera des données fictives. Les règles métier restent à développer progressivement avec Associations et la médiathèque.
