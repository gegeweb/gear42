# Références et mots-clés · Schéma 3

Les [douze principes du socle](socle-0.2.md) sont acquis. Cette revue précise les [décisions d’Identification](identification.md). Les douze règles ci-dessous sont validées. Le [DDL de référence](sql/catalog-v3.sql) et les [tests](../tests/schema-v3.cjs) fonctionnent uniquement sur une base vide de démonstration.

## Références fabricant

1. **Une ligne par période.** manufacturer_ref conserve l’UUID, l’article, la marque au moment de l’attribution, value pour l’affichage, value_key pour le contrôle strict, le rôle primary ou alternate, valid_from, valid_until et exception_reason. Une fin NULL désigne la référence active. Garder au plus un principal actif et plusieurs alternatives, sans répéter la même clé active sur un article, même avec dérogation. Le service construit la clé en NFC après retrait des espaces périphériques en conservant casse et zéros.

2. **Marque et doublons.** Une référence active reprend la marque courante, éventuellement absente. Sans marque, autoriser le même SKU sur deux fiches avec avertissement de rapprochement. L’absence de marque reste soumise à sa propre dispense à la validation. À marque connue, contrôler ensemble les deux rôles et les articles archivés. Toute nouvelle collision exige une dérogation motivée et tracée. Signaler les homonymes dans la recherche. Ne pas considérer une dérogation précédente comme un accord pour le prochain doublon.

3. **Remplacement et réemploi.** Clôturer les anciennes lignes avant d’insérer les nouvelles, y compris pour promouvoir une alternative ou changer de marque. Conserver la marque historique. Interdire la réécriture et la suppression d’une période close. Proposer le réemploi d’un ancien SKU après avertissement et confirmation si aucune attribution active ne s’y oppose. Afficher les résultats actifs avant les historiques avec leur période, une seule fiche par UUID. Un ancien code article reste réservé sans limite de durée.

## Sources et références externes

4. **Référentiel partagé.** external_source porte id, kind et name. Proposer supplier, manufacturer, distributor, database et other comme types initiaux extensibles. Un fabricant peut être à la fois marque commerciale et source documentaire, avec des identités indépendantes. Afficher les usages avant renommage et bloquer la suppression d’une source liée, même à une référence obsolète.

5. **Identité locale.** external_ref porte id, article_id, source_id, value, url, internal_note et status. Autoriser plusieurs valeurs par couple article et source. La même valeur peut exister auprès de deux sources ou pour plusieurs références d’une gamme. Unicité stricte du triplet article, source et valeur, tous états confondus. Garder les zéros initiaux. Le service contrôle les URL HTTP ou HTTPS facultatives, sans inclure de secret dans la fiche.

6. **Obsolescence réversible.** Créer les lignes actives. Lors d’un remplacement, rendre l’ancienne obsolète et créer la nouvelle dans une même transaction. Réactiver une valeur connue sur sa ligne existante. Conserver commentaire et URL sauf modification explicite. Exclure les commentaires des publications publiques et de la recherche générale. Proposer les autres données externes en interne par défaut. Ne pas propager ce changement au SKU, au statut fabricant ou à l’archivage.

## Codes-barres et QR codes

7. **Valeur exacte.** article_symbol porte id, article_id, format, payload, origin, source_label et payload_source. Identifiants de formats proposés pour la reprise de la maquette : code128, qr, ean13, data_matrix. Un code existant garde sa valeur exacte et éventuellement sa provenance. Refuser un second exemplaire du même triplet article, format et contenu. Autoriser une même valeur dans deux formats.

8. **Génération explicite.** Pour la première implémentation proposer Code 128 et QR avec internal_ref. Utiliser uniquement le numéro définitif sur six chiffres minimum. Vérifier la compatibilité du format avant création. Ne jamais corriger les zéros ou encoder une valeur provisoire. Le changement de code commercial ne touche pas les symboles. Un changement du contenu encodé requiert un remplacement explicite et une trace dans le journal. Le modèle garde le texte, le rendu graphique reste à développer.

9. **Recherche par lecture.** Rechercher d’abord le contenu exact dans le catalogue actif, avec filtre de format si disponible. Si plusieurs articles correspondent, afficher les candidats et leur provenance, sans choix automatique. Un même texte dans un SKU, une référence externe et un symbole ne crée aucune liaison. Traiter les données lues comme du texte, sans exécuter ni ouvrir automatiquement une URL.

## Mots-clés multilingues

10. **Identité stable.** keyword porte id, system_key facultative et visibility. Amorcer deux UUID avec clés immuables generic et in_house. Libellés initiaux « Générique » / « Generic » et « Fabrication interne » / « In-house fabrication ». Les conserver même inutilisés. Leur visibilité initiale est interne et modifiable. L’article ne reçoit aucune association implicite. Les mots-clés ordinaires ont une clé système NULL.

11. **Traductions et affectations.** keyword_label associe un libellé à chaque couple mot-clé et langue. Imposer par le service le libellé de référence, avec repli à la consultation si la traduction manque. Proposer un avertissement pour les homonymes. article_keyword relie une seule fois chaque couple article et mot-clé. Contrôler les dispenses via system_key, indépendamment des traductions. Avant de retirer un mot-clé qui motive une dispense, demander de corriger cette justification ou de réexaminer la fiche.

12. **Diffusion et impact.** Filtrer les mots-clés internes avant résolution linguistique pour toute publication publique. Respecter les règles de publication stricte. Un changement limité à un mot-clé interne sans effet sur une dispense conserve la validation. Avant de modifier une visibilité ou un libellé public, présenter les fiches touchées. Sur confirmation, journaliser le lot et faire repasser les fiches validées dont le contenu public change à « À vérifier ». Conserver les archives. Exclure toute suppression silencieuse en cascade.

## Limites du contrôle SQL

| Domaine | Contrôlé dans la proposition SQL | À assurer par le service |
| --- | --- | --- |
| Fabricant | Marque active cohérente, clôture, principal unique, rejet des doublons non justifiés | Normalisation, pertinence de la dérogation, avertissements, contrôles de validation et journal |
| Externe | Clés étrangères, triplet unique, états et valeur obligatoire | URL, réactivation explicite, confidentialité et historique |
| Symboles | Triplet unique, provenance, correspondance avec internal_ref à l’insertion et stabilité | Formats pris en charge, lecture, compatibilité, génération et remplacement |
| Mots-clés | Clés système protégées, visibilité, unicité des libellés par langue et des liaisons | Amorçage, traduction de référence, dispenses, propagation des impacts |

Les consommateurs utilisent des opérations explicites avec les clés étrangères et les déclencheurs récursifs activés sur chaque connexion. Les exemples n’autorisent aucun remplacement destructif par INSERT OR REPLACE. Le prototype Electron utilise toujours le schéma 2.
