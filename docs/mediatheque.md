# Gestion commune de la médiathèque · Gear42

Le [socle documentaire V1](architecture-referentiel-commun.md#stockage-documentaire-v1) couvre la mutualisation, les versions, les preuves, la sélection éditoriale et les droits. Les six rubriques de [Médias et documents](medias-documents.md) et les règles ci-dessous conservent les orientations de la médiathèque avancée après V1.

## Entrée et organisation

1. **Une médiathèque par référentiel.** Partager les ressources entre articles et réserver la sélection et l’ordre à chaque catalogue. Distinguer ressource logique, version, contenu physique et rattachement contextualisé. Classer par dossiers virtuels, types et mots-clés. Renommer une marque, déplacer un dossier virtuel ou modifier un code article ne déplace aucun original. Les restrictions communes priment sur les choix locaux.

2. **Modes de conservation.** Proposer la copie gérée par défaut pour un fichier local, la référence externe sur choix explicite et le lien distant pour une URL. Garder la provenance lors du passage en copie gérée. Ne jamais modifier, déplacer ni supprimer le fichier source. Un lien externe seul ne garantit pas la conservation d’une preuve. Proposer une copie datée lorsque les droits le permettent et signaler clairement une version non conservée.

3. **Import contrôlé.** Depuis la fiche ou la médiathèque, réutiliser une ressource ou ajouter fichiers, dossier, lot technique ou URL. Avant confirmation, présenter mode, provenance, accès interne par défaut, rattachements proposés, doublons, erreurs, dépendances manquantes et espace nécessaire. Préserver les chemins relatifs utiles au sein des lots. Ne jamais déduire une nouvelle révision du seul nom. Fournir un bilan par élément. Dans la fiche, annuler le brouillon abandonne les nouveaux rattachements et copies provisoires sans toucher aux ressources préexistantes.

4. **Stockage et reprise.** Conserver les métadonnées et les liens en base, les originaux gérés dans le dépôt documentaire du référentiel sous identifiants stables, le nom original en métadonnée. Isoler zone temporaire, dérivés régénérables et originaux. Vérifier la copie avant de rendre le rattachement visible. Journaliser les étapes pour reprendre après interruption. Un lot indivisible ne devient disponible qu’une fois complet. Voir la [proposition technique](architecture.md#médiathèque-et-sauvegardes).

## Intégrité et cycle de vie

5. **Dédoublonnage par contenu.** Utiliser taille et empreinte pour trouver les candidats, puis confirmer l’identité binaire avant mutualisation. Proposer la réutilisation si la ressource correspond. Conserver des fiches documentaires distinctes si provenance, droits ou usages diffèrent. Ne jamais fusionner automatiquement les droits ni révéler un doublon inaccessible. Respecter les périmètres de protection pour le stockage partagé. Une similitude visuelle ou un nom identique reste un indice.

6. **Versions immuables.** Distinguer correction de métadonnée, nouvelle version de fichier et révision métier. Conserver les contenus gérés et leurs liens historiques. Afficher les usages affectés avant adoption sélective. Figer les preuves et publications sur les versions citées. Rétablir une ancienne version par une nouvelle décision tracée sans effacer les suivantes. Réexaminer cadrages, citations, minutages ou compatibilités concernés selon le type. Appliquer les règles de retour à « À vérifier » déjà validées.

7. **Disponibilité et relocalisation.** Distinguer support déconnecté, fichier introuvable, contenu modifié, accès refusé, URL non vérifiée et retrait confirmé. Permettre de remapper un dossier déplacé avec aperçu et vérification fichier par fichier. À contenu identique, corriger la localisation sans changer la version. Sinon, proposer une nouvelle version ou conserver le lien en attente. Ne pas remplacer une preuve par le fichier désormais présent au même chemin.

8. **Ressources sans rattachement.** Distinguer ressource volontairement conservée en bibliothèque, ressource sans usage, version historique protégée, lien rompu et fichier physique sans enregistrement. Rechercher les usages dans tout le référentiel, y compris articles archivés, brouillons conservés, lots, annotations, justificatifs et publications. Un document sans article peut être utile. En cas d’incertitude, protéger le contenu et proposer un diagnostic sans révéler les usages restreints.

9. **Retrait, corbeille et purge.** Séparer détacher de la fiche, placer en corbeille et supprimer définitivement. Réserver la corbeille aux ressources sans dépendance à préserver. Prévoir une restauration avant purge et aucune purge automatique par défaut. Avant purge explicite, revérifier droits, usages, conservation historique et dernière référence physique. Afficher le gain réel estimé hors fichiers partagés. Ne supprimer que les copies gérées admissibles. Isoler les fichiers inconnus pour examen, sans les effacer. Permettre le nettoyage distinct des caches.

## Sauvegarde et restauration

10. **Instantané cohérent.** Sauvegarder le référentiel complet et ses fichiers à un état cohérent. Inclure données métier, paramètres des catalogues, historiques, autorisations, originaux gérés de toutes les versions conservées, lots et corbeille restaurable. Produire un manifeste versionné avec inventaire, tailles, empreintes et dépendances externes. Exclure caches régénérables, temporaires et secrets. Signaler tout original géré manquant ou altéré et ne pas qualifier cette sauvegarde de complète.

11. **Portabilité et conservation.** La sauvegarde standard préserve les références et URL sans en copier le contenu. Proposer une archive autonome intégrant séparément les fichiers référencés autorisés et vérifiés, sans changer le catalogue actif. Lister les dépendances restantes et indiquer les limites hors connexion. Prévoir destination hors du dépôt documentaire, seconde copie sur support distinct, protection adaptée aux pièces confidentielles, déclenchement manuel, calendrier et rétention configurables. Ne jamais éliminer la dernière sauvegarde vérifiée à la suite d’un échec.

12. **Restauration vérifiée.** Vérifier manifeste, versions prises en charge, intégrité de la base, empreintes et liens dans un dossier isolé. Restaurer le référentiel dans une cible distincte en préservant les identifiants. Pour la réimportation d’un catalogue, confronter les révisions communes et contextuelles avant tout rapprochement. Refuser un schéma futur incompatible. Tester toute migration sur la copie. Rapporter séparément les références externes à reconnecter. Un remplacement exige confirmation et sauvegarde préalable du catalogue courant.

## Scénarios de recette proposés

- Importer deux fichiers identiques de noms différents et deux fichiers différents de même nom. Vérifier que les premiers peuvent partager leur contenu et que les seconds restent distincts.
- Interrompre la copie d’un lot puis reprendre. Annuler ensuite une fiche et vérifier que les originaux de départ et les ressources déjà partagées subsistent.
- Détacher une notice de la dernière fiche visible. Une ancienne pesée la cite encore. Le diagnostic doit empêcher la purge sans dévoiler une preuve confidentielle.
- Déplacer un dossier externe contenant dix fichiers dont un modifié. Reconnecter les neuf identiques et soumettre le dixième à décision.
- Restaurer sur un poste hors ligne et ouvrir une ancienne preuve gérée. Distinguer le lien distant indisponible d’un original géré absent. Altérer une copie de test et vérifier que le catalogue courant reste intact.
