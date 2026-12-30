# Plans et fichiers techniques · Gear42

Les principes de la [médiathèque](medias-documents.md), des [documents techniques](documents-techniques.md) et des [compatibilités entre articles](compatibilites.md) sont acquis. Les douze principes ci-dessous sont validés.

## Identifier le contenu utile

1. **Classement par usage.** Distinguer plan CAO/DAO, modèle 3D, bibliothèque ou symbole Vectorworks, données acoustiques GLL, profil de console DMX, description GDTF et scène MVR. Séparer rôle, format, version du format, révision métier et version exacte du fichier. Permettre plusieurs usages par ressource. Conserver auteur, source, date, droits et documentation associée.

2. **Plans 2D.** Pour un DWG, DXF ou autre plan, préciser vue, calque ou feuille utile, cotation, unité du dessin, échelle de sortie et origine. Proposer un aperçu PDF lié à la révision source. Signaler les unités inconnues. Une cote extraite reste une proposition soumise aux contrôles de l’onglet Technique.

3. **Modèles 3D.** Pour STEP, OBJ, STL, glTF ou autre format, décrire unité, axes, point d’insertion, orientation, encombrement et niveau de détail. Distinguer géométrie simplifiée pour implantation, modèle détaillé et représentation de rendu. Comparer les dimensions uniquement si les axes, l’unité et la configuration physique correspondent. Une divergence appelle une vérification.

4. **Vectorworks.** Rattacher à l’article la ressource pertinente d’une bibliothèque partagée. Conserver version du fichier VWX, dossier interne, nom du symbole, représentation 2D, 3D ou hybride, point d’insertion et éventuel besoin de Spotlight. Vérifier séparément insertion graphique et utilisation comme objet métier. Au remplacement, signaler les symboles introuvables ou renommés. Voir la [documentation des symboles Vectorworks](https://app-help.vectorworks.net/2022/eng/VW2022_Guide/Symbols/Symbols.htm).

5. **Acoustique GLL.** Identifier le système, le modèle, la configuration, les options et préréglages documentés. Distinguer consultation et simulation dans chaque logiciel cible, notamment [EASE Focus](https://www.afmg.eu/en/ease-focus). Conserver les restrictions et dépendances indiquées par le fournisseur. Un essai sur une configuration ne couvre pas toute la gamme.

6. **Profils DMX.** Identifier constructeur, modèle, génération, micrologiciel, console ou logiciel, version de bibliothèque, nom du profil et mode. Pour chaque mode, conserver l’empreinte en canaux et, si disponibles, les positions relatives, fonctions, plages et canaux fins. Comparer ces informations au mode correspondant de l’article. Un même nombre de canaux ne suffit pas. L’adresse de départ relève de l’implantation. Voir l’[exemple de consultation des profils ETC](https://support.etcconnect.com/ETC/Consoles/ColorSource/Software_and_Programming/How_to_Check_DMX_Addressing_for_Fixtures_from_Fixture_Library_and_Edit_Profiles).

7. **Descriptions GDTF.** Relever l’identifiant du type d’appareil si disponible, la révision, les géométries, les modes DMX et les fonctions décrites. Relier explicitement un mode au profil correspondant de la console. Vérifier séparément import, géométrie, visualisation et commande. Ne pas déduire une prise en charge complète de la seule ouverture du fichier.

8. **Scènes MVR.** Conserver une scène commune à plusieurs références et repérer les occurrences concernées par identifiant, nom et mode. Distinguer position, orientation et adressage propres à la scène des propriétés permanentes de l’article. Inventorier les types GDTF et ressources manquantes. Proposer un rapprochement avec le catalogue sans création automatique d’article ni de composition. Garder la scène interne par défaut. Voir la [présentation conjointe de GDTF et MVR](https://gdtf.eu/blog/metaverse-standards-forum-gdtf-and-mvr-petr-van%C4%9Bk-and-arnaud-grosjean/media/GDTF_and_MVR_to_MSF_3D_Asset_Interoperability_Working_Group.pdf).

## Évaluer et distribuer

9. **Environnements cibles.** Maintenir au catalogue un référentiel d’éditeurs, logiciels, éditions, versions, plateformes, extensions et bibliothèques. Permettre un lien vers un article logiciel existant sans exiger la création d’une licence. Évaluer une version de fichier et son élément interne pour une opération, un environnement et, si pertinent, un équipement, une variante, un micrologiciel et un mode précis. Cette évaluation orientée du fichier ne crée aucune nouvelle relation entre articles.

10. **Résultat et preuve.** Afficher « Compatible », « Sous conditions », « Incompatible » ou « Indéterminé » pour chaque usage. Expliciter conditions, limites, motif d’échec et données manquantes. Distinguer déclaration du fournisseur, contrôle automatique et essai humain daté avec résultat et justificatif. Un conflit non résolu impose une revue. Une version inconnue ou non testée ne reçoit aucun avis favorable par extrapolation. Réutiliser les comparaisons de versions et les contrôles par mode déjà définis.

11. **Dépendances et conversions.** Inventorier textures, références externes, profils, extensions et autres fichiers requis ou facultatifs. Distinguer intégrité du lot et compatibilité fonctionnelle. Une dépendance indispensable absente empêche de déclarer le lot prêt pour cet usage. Conserver séparément les conversions avec source exacte, outil, version, paramètres et pertes connues. Réévaluer le résultat. Prévoir un aperçu statique sans exécution automatique de contenu.

12. **Choix, révision et diffusion.** Filtrer par article, usage et environnement. Autoriser un fichier privilégié par contexte sans masquer les autres choix ni les réserves. Présenter l’impact d’une mise à jour sur les usages, essais et publications. Garder les anciennes preuves et demander une nouvelle vérification des usages touchés. Pour un export, contrôler chaque droit, y compris les dépendances, exclure les chemins privés et signaler les éléments manquants. Bloquer un lot obligatoire incomplet. Appliquer les règles de validation et de diffusion de la médiathèque.

## Scénarios fictifs de recette

- Deux articles utilisent deux symboles du même VWX. Une mise à jour renomme un seul symbole. Signaler le rattachement concerné et conserver les preuves antérieures.
- Deux modes DMX de 16 canaux inversent gradateur et stroboscope. Signaler la contradiction pour la commande malgré une géométrie GDTF validée.
- Une scène MVR contient huit occurrences d’un projecteur et un type inconnu. Retrouver les huit occurrences depuis une fiche et laisser le type inconnu à rapprocher.
- Un modèle sans texture reste utilisable pour l’implantation si sa géométrie suffit. Signaler le lot incomplet pour le rendu texturé.

La maquette 0.2 illustrera ces parcours avec des données fictives. Les lecteurs spécialisés, analyses automatiques et conversions restent à étudier format par format.
