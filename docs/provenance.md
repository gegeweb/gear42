# Provenance et vérification des valeurs techniques

## Décisions acquises

Le catalogue centralise les [sources externes](identification.md) et partage les ressources de sa médiathèque. Les valeurs conservent leurs justificatifs et leur historique. Les traitements assistés respectent les verrous et signalent les conflits. Les données de sécurité exigent une vérification humaine. La [validation de la fiche](indicateurs.md) reste une décision distincte.

## Douze principes validés

### Retrouver l’origine d’une valeur

1. **Révision.** Tracer chaque révision d’une valeur simple, d’une occurrence ou d’une cellule composée avec auteur ou traitement, date, saisie originale et unité. Un déplacement conserve les liens par UUID. Une duplication ne transmet aucune vérification.
2. **Origine et acquisition.** Séparer l’origine de l’information (fabricant, fournisseur, mesure interne, calcul, origine inconnue) de son acquisition (saisie, import, OCR, extraction assistée). Pour un calcul, remonter à la formule et aux entrées. Documenter séparément une dérogation manuelle.
3. **Sources partagées.** Réutiliser la source du catalogue et, si pertinente, la référence externe de l’article. Un document peut servir à plusieurs articles sans leur imposer une référence commerciale. Une mesure interne peut citer un protocole, ses conditions et sa date.
4. **Justificatifs.** Associer plusieurs preuves à une révision et réutiliser une preuve pour plusieurs valeurs. Pointer vers une version précise de la médiathèque avec page, tableau ou zone, ou vers une URL datée avec extrait facultatif. Signaler qu’une URL seule ne garantit pas la conservation du contenu. Garder les preuves et notes internes hors publication publique par défaut.

### Apprécier et vérifier

5. **Confiance.** Qualifier la valeur dans son contexte. « Non évaluée » par défaut, « Faible » si l’origine est incertaine, « Moyenne » si la preuve est indirecte, « Élevée » si une preuve directe correspond au modèle et aux conditions. Conserver séparément le score d’extraction éventuel. Aucun niveau ne valide la valeur.
6. **Conflits.** Comparer modèle, variante, conditions, unités et qualificatifs avant de signaler une divergence. Conserver les propositions avec leurs preuves à côté de la valeur retenue. Permettre de confirmer la valeur, retenir une proposition ou différer la décision. Historiser le motif de l’arbitrage. Une proposition rejetée reste consultable.
7. **Vérification humaine.** Distinguer « Non vérifiée », « À revoir » et « Vérifiée » par révision. Enregistrer auteur, date et preuves examinées. Une nouvelle saisie commence non vérifiée. Modifier une valeur vérifiée ou ses conditions la place à revoir. Une conversion d’affichage ou un renommage de source conserve la vérification.
8. **Réexamen ciblé.** Une nouvelle édition documentaire conserve les liens à l’ancienne. Lister les valeurs concernées et signaler pour réexamen les passages modifiés, devenus inaccessibles ou contredits. Si le rapprochement est incertain, demander une revue. Une simple nouvelle édition ne remplace aucune valeur. Un calcul vérifié doit être revu si sa formule ou ses entrées utiles changent.

### Protéger les données

9. **Exigences de preuve.** Permettre de demander un justificatif, une vérification humaine ou les deux pour une propriété renseignée. Leur absence bloque la validation si exigés, sans retirer le point de complétude d’une valeur conforme. Pour la sécurité, imposer la vérification humaine sans dérogation et proposer un justificatif obligatoire. Un conflit de sécurité non résolu bloque la validation et la publication publique. Rouvrir la fiche validée pour examen si une vérification obligatoire devient caduque.
10. **Portée du verrou.** Proposer un verrou sur une valeur, une cellule ou toute une occurrence composée. Un verrou de ligne couvre ses cellules. Empêcher aussi la suppression ou le remplacement indirect d’une cellule protégée. Autoriser les commentaires, nouvelles preuves, alertes et propositions concurrentes. Vérifier et verrouiller restent deux gestes indépendants.
11. **Déverrouillage.** Exiger une action explicite et un motif pour lever un verrou. Tracer auteur et date. Appliquer les mêmes protections à l’édition, aux imports, à l’enrichissement et à la restauration. Avant toute écriture, contrôler la révision courante et les verrous dans le service métier. Protéger une surcharge manuelle et sa sélection tout en laissant le [calcul de comparaison](calculs.md) évoluer.
12. **Interface.** Dans Technique, signaler discrètement les exceptions et le verrou. Ouvrir un détail « Sources et vérification » depuis la ligne ou la cellule. Y réunir valeur retenue, origine, justificatifs, confiance, vérification, propositions et historique. Filtrer les valeurs sans justificatif, à revoir, en conflit ou verrouillées. Ces filtres ne changent pas la complétude.

## Scénarios de recette fictifs

- Deux fiches partagent une notice. Après révision d’un tableau, retrouver les cellules concernées sans changer les liens historiques ni les valeurs retenues.
- Une impédance vérifiée et verrouillée de 8 Ω reçoit une proposition OCR de 4 Ω. Vérifier la variante. Si les 4 Ω concernent un autre modèle, rejeter la proposition avec motif et conserver 8 Ω. Pour une contradiction réelle, demander une revue même sous verrou.
- Déplacer une ligne contenant une cellule verrouillée, puis tenter son remplacement par import et sa suppression manuelle. Le déplacement préserve la preuve et les deux écritures sont refusées.
- Une donnée de sécurité conforme mais non vérifiée compte dans la complétude. Vérifier que la validation reste bloquée même avec une confiance élevée et que la vérification ne verrouille pas automatiquement la valeur.
