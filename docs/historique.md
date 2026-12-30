# Historique des valeurs techniques · Gear42

## Décisions acquises

Les [occurrences](listes-et-occurrences.md) ont une identité stable. Les [preuves, vérifications et verrous](provenance.md) sont traçables. Toute restauration tient compte des modifications ultérieures. Les [calculs](calculs.md) et la [validation](indicateurs.md) suivent les règles en vigueur.

## Douze principes validés

### Consulter

1. **Révision de fiche.** Regrouper les changements d’un enregistrement effectif dans une révision numérotée par article, avec identifiant stable. Une annulation ou un enregistrement sans changement ne crée rien. Relier les révisions d’un même import par l’identifiant du lot.
2. **Détail.** Conserver date, auteur ou traitement, origine, motif éventuel, cible et état avant et après. Distinguer les saisies, retraits, déplacements, preuves, contrôles et verrous des conséquences automatiques. Mémoriser les versions de règles et de formules utiles à la lecture historique.
3. **Accès.** Depuis Technique, ouvrir le journal de la fiche filtré sur les données techniques. Depuis une ligne ou cellule, ouvrir son historique ciblé. Filtrer par période, auteur, origine, lot et nature du changement. Les révisions enregistrées restent consultables après restauration.

### Comparer

4. **Deux états.** Comparer deux révisions enregistrées, dont la dernière par défaut. Montrer les différences seules avec option de contexte. Distinguer absence, zéro, faux, ajout, retrait, déplacement et modification. Une donnée historique inconnue reste signalée comme telle.
5. **Identité et mesures.** Apparier par UUID et rôle, y compris après réordonnancement. Montrer les saisies originales et comparer les mesures normalisées sans arrondi d’affichage, avec opérateurs et tolérances. Distinguer changement de saisie équivalente, modification physique et changement de présentation.
6. **Modifications intermédiaires.** Pour reprendre un état ancien, montrer la cible, la dernière valeur enregistrée et les interventions intermédiaires. Pour annuler un lot, comparer en plus l’état juste après le lot à l’état actuel. Signaler toute intervention ultérieure sur la même cible, même si sa valeur finale est identique. Ne jamais présélectionner ces conflits.

### Restaurer

7. **Sélection explicite.** Choisir une valeur, une cellule, une occurrence ou plusieurs changements. Distinguer rétablir une valeur retirée, retirer une valeur ajoutée et rétablir un ordre. Restaurer une cellule ne touche ni aux autres cellules ni à l’ordre. Si la ligne a disparu, demander sa réintégration explicite avec son identité d’origine et contrôler les doublons.
8. **Règles actuelles.** Contrôler verrous, type, unités, cardinalités, options et famille. Refuser toute écriture protégée, y compris indirecte. Proposer séparément de conserver une ancienne donnée hors nomenclature ou de la réintroduire selon les [règles d’héritage](heritage.md). Ne jamais réactiver implicitement une exclusion, une ancienne formule ou une règle de famille.
9. **Provenance.** Rattacher la nouvelle révision à la révision source et à ses preuves datées. Conserver les preuves ultérieures dans leur contexte historique. Signaler les justificatifs indisponibles. Ne recopier ni ancienne vérification, ni verrou, ni statut de validation. Soumettre les valeurs modifiées à réexamen et maintenir les obligations de sécurité.
10. **Aperçu.** Répercuter la sélection sur les calculs, surcharges, KPI, indicateurs, champs dynamiques et statut. Recalculer les résultats dérivés à partir des entrées actuelles après simulation. Une ancienne surcharge peut être proposée si elle reste autorisée et justifiée. Un résultat historique ne devient jamais une saisie implicite.
11. **Confirmation.** Demander un motif. Si des modifications locales sont en cours, les préserver et demander de les enregistrer ou de les abandonner explicitement avant restauration. Dans une transaction par fiche, revérifier révision, règles et verrous. Si le contexte a changé, ne rien écrire et renouveler l’aperçu. Toute sélection bloquée doit être corrigée ou réduite explicitement.
12. **Nouvelle révision.** Enregistrer ensemble la sélection et ses conséquences, avec les références aux révisions sources. Préserver les données indépendantes. Une modification significative fait repasser la fiche validée à « À vérifier ». Une restauration peut elle-même être compensée par une nouvelle restauration contrôlée.

## Recette proposée

| Révision | Impédance | SPL maximal | Événement |
|---|---|---|---|
| 12 | 8 Ω | 129 dB SPL | État initial fictif |
| 13 | 4 Ω | 126 dB SPL | Import |
| 14 | 4 Ω | 128 dB SPL | Correction manuelle du SPL |
| 15 | 8 Ω | 128 dB SPL | Annulation sélective de l’import pour l’impédance |

Vérifier que le SPL est signalé comme modifié après import et reste intact. Répéter avec un verrou posé sur l’impédance après l’aperçu. Aucune révision 15 ne doit alors être créée. Tester aussi la comparaison de 48 kHz et 48 000 Hz, le déplacement d’une ligne composée puis la restauration d’une cellule, et l’abandon d’un aperçu sans écriture.
