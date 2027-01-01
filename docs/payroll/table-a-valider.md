# Valeurs légales de la paie : table à valider par l'expert-comptable

> **Aucun texte officiel n'a été ouvert pour établir cette table.** « Recoupé » veut dire retrouvé par une
> seconde recherche dans d'autres extraits, non lu dans le texte. « À trancher » veut dire que le relevé ne
> conclut pas. La table entière se valide, pas seulement ce qui est à trancher : Klasso ne calcule aucune vraie
> fiche avant.

- **Version des règles** : `2027.1`
- **Arrêtée au** : 1er janvier 2027
- **À lire avec** : `docs/payroll/droit-applicable-tunisie.md`. La colonne « Droit applicable » renvoie à ses
  lignes (B1, D5…), qui donnent le détail, les réserves et les sources.
- **Un essai compare cette table au code** (`packages/shared/src/payroll/legal/`) : une valeur ou un état
  changé d'un seul côté le fait échouer.

## Les valeurs

Une valeur tient jusqu'à ce qu'une ligne du même nom, plus récente, la remplace. Une ligne datée du
2025-01-01 donne le droit en vigueur à ce jour ; le texte peut être plus ancien.

| Valeur | Ce que le moteur applique | Dès le | Choisie par | Texte | Droit applicable | État | Accord |
|---|---|---|---|---|---|---|---|
| `income-tax-scale` | 0,00 % dès 0,000 DT ; 15,00 % au-delà de 5 000,000 DT ; 25,00 % au-delà de 10 000,000 DT ; 30,00 % au-delà de 20 000,000 DT ; 33,00 % au-delà de 30 000,000 DT ; 36,00 % au-delà de 40 000,000 DT ; 38,00 % au-delà de 50 000,000 DT ; 40,00 % au-delà de 70 000,000 DT | 2025-01-01 | le jour du paiement | Code de l'IRPP et de l'IS, art. 44-I ; loi n° 2024-48 (loi de finances 2025), art. 36 ([source](https://jibaya.tn/wp-content/uploads/2025/01/Note-Commune-03-1.pdf)) | B1 | **à trancher** | ☐ |
| `professional-expenses` | 10,00 %, au plus 2 000,000 DT par an | 2025-01-01 | le jour du paiement | Code de l'IRPP et de l'IS, art. 26 ; loi n° 2016-78 (loi de finances 2017), art. 14-2 ([source](https://jibaya.tn/wp-content/uploads/2026/03/Code_IRPP_IS_2026_fr.pdf)) | B3 | recoupé | ☐ |
| `head-of-family-deduction` | 300,000 DT par an | 2025-01-01 | le jour du paiement | Code de l'IRPP et de l'IS, art. 5 et 40-I ([source](https://jibaya.tn/wp-content/uploads/2026/03/Code_IRPP_IS_2026_fr.pdf)) | B4 | recoupé | ☐ |
| `child-deduction` | 100,000 DT par an et par enfant, pour les 4 premiers | 2025-01-01 | le jour du paiement | Code de l'IRPP et de l'IS, art. 40-II et 40-III ([source](https://jibaya.tn/wp-content/uploads/2026/03/Code_IRPP_IS_2026_fr.pdf)) | B5 | recoupé | ☐ |
| `student-child-deduction` | 1 000,000 DT par an, à la place de la précédente | 2025-01-01 | le jour du paiement | Code de l'IRPP et de l'IS, art. 40-II et 53 ; loi n° 2012-27, art. 34 ([source](https://jibaya.tn/wp-content/uploads/2026/03/Code_IRPP_IS_2026_fr.pdf)) | B6, B9 | **à trancher** | ☐ |
| `disabled-child-deduction` | 2 000,000 DT par an et par enfant | 2025-01-01 | le jour du paiement | Code de l'IRPP et de l'IS, art. 40-II et 53 ; loi n° 2012-27, art. 34 ([source](https://jibaya.tn/wp-content/uploads/2026/03/Code_IRPP_IS_2026_fr.pdf)) | B7, B9 | **à trancher** | ☐ |
| `pays-per-year` | 12 paies | 2025-01-01 | le jour du paiement | Code de l'IRPP et de l'IS, art. 53-I ([source](https://jibaya.tn/wp-content/uploads/2026/03/Code_IRPP_IS_2026_fr.pdf)) | B11, B12 | **à trancher** | ☐ |
| `occasional-work-withholding` | 15,00 % du brut | 2025-01-01 | le jour du paiement | Code de l'IRPP et de l'IS, art. 53 § II bis ; note commune n° 12/2015 ([source](https://jibaya.tn/wp-content/uploads/2024/02/Note-commune-n-12-1.pdf)) | B20, B21 | recoupé | ☐ |
| `solidarity-contribution` | 0,50 % de tout le revenu net imposable ; rien jusqu'à 5 000,000 DT par an | 2025-01-01 | le jour du paiement | Loi n° 2017-66 (loi de finances 2018), art. 53 ; note commune n° 1/2023 ([source](https://www.jurisitetunisie.com/download_nc.php?f=NC2023_01F.pdf)) | B16 à B19 | recoupé | ☐ |
| `cnss-employee` | 9,18 % | 2025-01-01 | le mois de la paie | Loi n° 60-30, art. 40 à 42 ; décret n° 2007-1406 ([source](https://www.cnss.tn/fr/web/employeur/emp_asset_services/-/asset_publisher/sYQ8/content/emp_secteur-non_agr6_assiette?secteur=1)) | A2, A4 | recoupé | ☐ |
| `cnss-employer` | 16,57 % | 2025-01-01 | le mois de la paie | Loi n° 60-30, art. 40 à 42 ; décret n° 2007-1406 ([source](https://www.cnss.tn/fr/web/employeur/emp_asset_services/-/asset_publisher/sYQ8/content/emp_secteur-non_agr6_assiette?secteur=1)) | A2, A4 | recoupé | ☐ |
| `job-loss-fund-employee` | 0,50 % | 2025-01-01 | le mois de la paie | Loi n° 2024-48 (loi de finances 2025), art. 17 ([source](https://jibaya.tn/wp-content/uploads/2024/12/Loi2024_48.pdf)) | A3, A4 | recoupé | ☐ |
| `job-loss-fund-employer` | 0,50 % | 2025-01-01 | le mois de la paie | Loi n° 2024-48 (loi de finances 2025), art. 17 ([source](https://jibaya.tn/wp-content/uploads/2024/12/Loi2024_48.pdf)) | A3, A4 | recoupé | ☐ |
| `training-tax` | 2,00 % du brut | 2025-01-01 | le jour du paiement | Loi n° 88-145, art. 29 et 30 ; prise de position DGELF n° 566 du 29 avril 2010 ([source](http://www.profiscal.com/doctrine/BasePdf/2010/DGELF/PP-2010-DGELF-0566.pdf)) | C1, C3, C4 | **à trancher** | ☐ |
| `housing-fund` | 1,00 % du brut | 2025-01-01 | le jour du paiement | Loi n° 77-54 du 3 août 1977 ; prise de position DGELF n° 566 du 29 avril 2010 ([source](http://www.profiscal.com/doctrine/BasePdf/2010/DGELF/PP-2010-DGELF-0566.pdf)) | C2, C3, C4 | **à trancher** | ☐ |
| `monthly-hours` | 48 h : 208,00 heures par mois ; 40 h : 173,33 heures par mois | 2025-01-01 | le mois de la paie | Code du travail, art. 79 ([source](https://www.justice.gov.tn/fileadmin/medias/references_juridiques/codes_juridiques/travailFr.pdf)) | D1, D2 | recoupé | ☐ |
| `minimum-wage-transport` | 36,112 DT par mois | 2025-01-01 | le mois de la paie | Décret n° 82-503 du 16 mars 1982, modifié par le décret n° 2015-1764 ([source](https://guide.tia.gov.tn/fr/production_factors)) | D5 | **à trancher** | ☐ |
| `minimum-wage-attendance` | 2,080 DT par mois | 2025-01-01 | le mois de la paie | Aucun texte trouvé pour la prime de présence ([source](https://guide.tia.gov.tn/fr/production_factors)) | D5 | **à trancher** | ☐ |
| `solidarity-contribution` | 0,50 % de tout le revenu net imposable ; rien jusqu'à 5 000,000 DT par an | 2026-01-01 | le jour du paiement | Loi n° 2017-66, art. 53 ; loi n° 2025-17 (loi de finances 2026), art. 87 ([source](https://jibaya.tn/docs/note-commune-n01-2026/)) | B16 à B19 | recoupé | ☐ |
| `minimum-wage-month` | 48 h : 554,736 DT ; 40 h : 470,251 DT | 2026-01-01 | le mois de la paie | Décret n° 2026-67 du 30 avril 2026 ([source](https://www.juridoc.tn/fr/document/decret-n--2026-67-du-30-avril-2026-fixant-le-salaire-minimum-interprofessionnel-garanti-dans-les-secteurs-non-agricoles-regis-par-le-code-du-travail/129401)) | D1, D2 | recoupé | ☐ |
| `minimum-wage-hour` | 48 h : 2,667 DT ; 40 h : 2,713 DT | 2026-01-01 | le mois de la paie | Décret n° 2026-67 du 30 avril 2026 ([source](https://www.juridoc.tn/fr/document/decret-n--2026-67-du-30-avril-2026-fixant-le-salaire-minimum-interprofessionnel-garanti-dans-les-secteurs-non-agricoles-regis-par-le-code-du-travail/129401)) | D1, D2 | recoupé | ☐ |
| `solidarity-contribution` | 1,00 % de tout le revenu net imposable ; rien jusqu'à 5 000,000 DT par an | 2027-01-01 | le jour du paiement | Loi n° 2017-66, art. 53 ; fin de la réduction de la loi n° 2025-17, art. 87 ([source](https://www.tustex.com/economie-actualites-economiques/retour-de-la-css-au-taux-de-droit-commun-a-partir-du-1er-janvier-2027)) | B16 à B19 | recoupé | ☐ |
| `minimum-wage-month` | 48 h : 582,400 DT ; 40 h : 493,304 DT | 2027-01-01 | le mois de la paie | Décret n° 2026-67 du 30 avril 2026 ([source](https://www.juridoc.tn/fr/document/decret-n--2026-67-du-30-avril-2026-fixant-le-salaire-minimum-interprofessionnel-garanti-dans-les-secteurs-non-agricoles-regis-par-le-code-du-travail/129401)) | D1, D2 | recoupé | ☐ |
| `minimum-wage-hour` | 48 h : 2,800 DT ; 40 h : 2,846 DT | 2027-01-01 | le mois de la paie | Décret n° 2026-67 du 30 avril 2026 ([source](https://www.juridoc.tn/fr/document/decret-n--2026-67-du-30-avril-2026-fixant-le-salaire-minimum-interprofessionnel-garanti-dans-les-secteurs-non-agricoles-regis-par-le-code-du-travail/129401)) | D1, D2 | recoupé | ☐ |
| `minimum-wage-month` | 48 h : 611,520 DT ; 40 h : 517,571 DT | 2028-01-01 | le mois de la paie | Décret n° 2026-67 du 30 avril 2026 ([source](https://www.juridoc.tn/fr/document/decret-n--2026-67-du-30-avril-2026-fixant-le-salaire-minimum-interprofessionnel-garanti-dans-les-secteurs-non-agricoles-regis-par-le-code-du-travail/129401)) | D1, D2 | recoupé | ☐ |
| `minimum-wage-hour` | 48 h : 2,940 DT ; 40 h : 2,986 DT | 2028-01-01 | le mois de la paie | Décret n° 2026-67 du 30 avril 2026 ([source](https://www.juridoc.tn/fr/document/decret-n--2026-67-du-30-avril-2026-fixant-le-salaire-minimum-interprofessionnel-garanti-dans-les-secteurs-non-agricoles-regis-par-le-code-du-travail/129401)) | D1, D2 | recoupé | ☐ |

Le taux des accidents du travail n'a pas de ligne : il est notifié par la CNSS à chaque école, qui le saisira.

## Les points à trancher d'abord

1. Enfants : les pièces à demander pour l'enfant étudiant et pour l'enfant infirme (arrêté du ministre des finances du 29 mars 2013, non trouvé : sans pièce enregistrée, pas de déduction) ; le rang des enfants (selon un cours ancien, un cinquième enfant ne déduit rien, même quand l'un des quatre premiers cesse d'être à charge) ; la règle qui réserve la déduction des enfants au chef de famille, que personne n'a revue.
2. Treizième mois : le moteur compte douze paies par an. Est-ce juste quand le contrat prévoit un treizième mois ?
3. Entrée ou sortie en cours d'année : impôt annualisé sur douze mois. C'est la pratique décrite par les cabinets, non un texte lu (position DGELF n° 1844 de 2014, non lue). Pour un mois incomplet, ce qui s'annualise : le salaire du mois entier, ou la somme payée.
4. TFP et FOPROLOS : les exceptions, non recoupées. La personne physique imposée au forfait et l'association seraient hors de la TFP ; une exonération de TFP de trois ans est citée pour certaines petites entreprises nouvelles et pour les projets du secteur de l'enfance ; le cas d'un jardin d'enfants tenu par une personne physique n'est pas établi. Le moteur n'applique les deux taxes que si l'école se dit assujettie.
5. Accidents du travail : entre 0,4 % et 4 % selon l'activité. Aucune valeur par défaut : le taux notifié par la CNSS sera saisi par l'école.
6. Enseignants payés à l'heure. Celui dont l'école est l'activité unique ou principale est un salarié ordinaire, imposé au barème : cela se déduit du texte, sans exemple officiel. À trancher : la preuve de l'activité principale (une déclaration signée), un seuil d'exonération cité par des sources et à lire dans le texte, la CSS due ou non sur une paie à 15 %, la CNSS due ou non pour un agent public. Un propriétaire ou un gérant non salarié ne relève pas du régime des salariés (relevé, appui moyen) : la marque « cotise à la CNSS » vaut aussi pour lui.
7. L'arrondi : aucun texte trouvé. Le moteur arrondit au millime le plus proche quand un montant devient une ligne, ce qui reproduit les deux exemples publiés ; la retenue CNSS tient en deux lignes arrondies chacune. À vérifier sur un bordereau de la CNSS de 2026 : le fonds de perte d'emploi y figure-t-il à part ou dans le taux, et est-il toujours appelé au premier trimestre 2027 ?
8. La date qui choisit chaque valeur : le jour du paiement pour la CSS (confirmé) ; le même jour pour le barème et les déductions, la période pour la CNSS et le SMIG (choix de Klasso). Le cas d'un salaire de décembre 2026 payé en janvier 2027. La CSS juste au-dessus du seuil de 5 000 DT (exemple 5), que les vérifications n'ont pas regardée.
9. Les seuils du barème au-dessus de 20 000 DT, à relire dans le texte. Les éléments de paie : l'article 38 exonère les allocations qui couvrent des frais justifiés de l'emploi, la gratification de fin de service dans les limites du droit du travail et les prestations de sécurité sociale (seconde vérification) ; le sort des autres indemnités, transport en espèces et présence compris, n'est pas recoupé, et « imposable » reste le choix par défaut. Les exclusions de la base CNSS (décret n° 2003-1098). Le moteur lit deux marques par élément ; la liste des éléments reste à écrire avec vous.
10. Le prorata d'un mois incomplet en jours calendaires couverts sur jours du mois (choix de la conception). Le SMIG : selon l'énoncé corrigé du relevé, la rémunération totale se compare à celle d'un salarié payé au SMIG, soit le SMIG plus 36,112 DT de transport et 2,080 DT de présence par mois (592,928 DT à 48 h et 508,443 DT à 40 h en 2026). L'avertissement compare à ce total. À valider : ces deux montants en 2027 (aucun montant revalorisé n'a été vu, aucun texte trouvé pour la prime de présence) et leur prorata pour un temps partiel ou un salarié payé à l'heure. Le moteur ne reçoit pas encore les heures du contrat : il juge un temps plein, et l'avertissement ne sera montré à un temps partiel qu'une fois ce prorata tranché.

## Ce que fait le moteur quand le texte se tait

À valider au même titre que les valeurs.

- **Arrondi.** Chaque montant de l'année (frais professionnels, impôt, CSS) est arrondi une fois au millime, puis
  divisé par le nombre de paies et arrondi de nouveau. Un demi-millime monte.
- **Enfants.** Chaque enfant compte une seule fois. Parmi les quatre, les étudiants passent d'abord ; les
  enfants infirmes viennent en plus des quatre.
- **Mois incomplet.** La somme réellement payée est annualisée, non le salaire du mois entier.
- **Prime.** La CSS suit la même méthode que l'impôt, avec et sans la prime : une prime qui fait passer le seuil
  de 5 000 DT porte la CSS de toute l'année. Une prime cotisable mais non imposable ne rend pas d'impôt.
- **Régime de 15 %.** Il porte sur les seuls éléments imposables, sans barème, sans déduction et sans CSS.
- **TFP et FOPROLOS.** Ils portent sur tout le brut et suivent le jour du paiement.
- **SMIG.** L'avertissement ignore les primes exceptionnelles et ne se donne pas sur un mois incomplet.

## Les exemples que les essais fixent

Montants en dinars. À refaire par l'expert-comptable, au moins les exemples 1, 2, 7, 10 et 11.

Le simulateur de Klasso (Ressources humaines, Fiches de paie) refait les exemples 1 à 3 et 6 à 11,
et tout autre salaire d'un mois entier. Il montre la base et le taux de chaque ligne, et n'enregistre rien.

| # | Cas | Attendu | Origine | Accord |
|---|---|---|---|---|
| 1 | Brut 2 000,000, célibataire, sans enfant, payé en décembre 2026 | CNSS 193,600 ; imposable de l'année 19 676,800 (frais plafonnés à 2 000) ; impôt 264,100 ; CSS 8,199 ; net 1 534,101 | deux simulateurs en ligne (2026), recalculé par la vérification | ☐ |
| 2 | Le même, payé le 2027-01-05 | CSS 16,397 ; net 1 525,903 | dérivé au relevé | ☐ |
| 3 | Brut 1 575,000, célibataire, payé en janvier 2027 | CNSS 152,460 ; impôt 174,238 ; CSS 12,803 ; net 1 235,499 (publiés : 174,24, 12,80 et 1 235,50) | presse, lue dans un extrait ; le brut et le taux de 9,68 % sont déduits par recalcul | ☐ |
| 4 | Revenu net imposable de 40 000 DT | CSS de l'année : 200 en 2026, 400 en 2027 | relevé | ☐ |
| 5 | Imposable de l'année à 5 000,000, puis à 5 000,012 | rien ; puis, pour l'année, impôt 0,002 et CSS 50,000 à 1 % : la CSS porte sur tout le revenu | calcul de Klasso ; l'effet de seuil est à valider (point 8) | ☐ |
| 6 | SMIG 48 h de 2027 pour tout brut, célibataire | imposable d'environ 5 681 ; environ 8,5 d'impôt et 4,7 de CSS par mois (moteur : 5 681,059, 8,513 et 4,734) ; aux cas 6 à 8, le brut est le SMIG seul : le moteur avertit aussi « sous le SMIG » (point 10) | ordres de grandeur du relevé ; aucune déduction propre au SMIG depuis 2014 (seconde vérification) | ☐ |
| 7 | Le même, chef de famille, quatre enfants | imposable d'environ 4 981 : ni impôt ni CSS | relevé | ☐ |
| 8 | SMIG 40 h de 2027, célibataire | imposable d'environ 4 812 : ni impôt ni CSS | relevé | ☐ |
| 9 | Cas 2, chef de famille, quatre enfants (700 DT déduits) | imposable 18 976,800 ; impôt 249,517 ; CSS 15,814 ; net 1 541,069 | calcul de Klasso | ☐ |
| 10 | Cas 1, plus un treizième mois de 2 000,000 | sur la prime : CNSS 193,600 ; impôt 525,760 (3 694,960 − 3 169,200) ; CSS 9,032 ; net 1 271,608 | calcul de Klasso ; méthode recoupée (art. 53-I) | ☐ |
| 11 | Enseignant payé à l'heure au régime de 15 % : 18 h à 25,000 | brut 450,000 ; retenue 67,500 ; pas de CSS (hypothèse) ; CNSS si la personne y cotise | calcul de Klasso ; régime recoupé pour un enseignant fonctionnaire, le reste au point 6 | ☐ |
| 12 | Choix par date | SMIG 554,736 pour 2026-12 et 582,400 pour 2027-01 ; CSS selon le jour de paiement ; période 2025-12 refusée | valeurs datées | ☐ |
| 13 | Contrat commencé le 24 novembre 2026, à 1 200,000 par mois | 7 jours sur 30 : base 280,000, avertissement « mois incomplet » | calcul de Klasso, convention à valider | ☐ |
| 14 | Mois entier de janvier 2027 payé 540,000 en tout, primes comprises | avertissement « sous le SMIG » à 48 h, aucun à 40 h : vrai que l'on compare au SMIG seul ou au total du point 10 | valeurs datées | ☐ |

## Validation

| | |
|---|---|
| Nom | |
| Cabinet, numéro d'inscription à l'ordre | |
| Date | |
| Valeurs corrigées (nom de la ligne, nouvelle valeur, texte) | |
| Réserves | |
| Signature | |
