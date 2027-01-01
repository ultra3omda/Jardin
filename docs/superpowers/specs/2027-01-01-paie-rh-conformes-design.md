# Design — Paie et RH conformes au droit tunisien

- **Date** : 2027-01-01
- **Statut** : proposé le 2027-01-01. V0 et V1, sans migration, lancées le même jour sur reprise demandée par le propriétaire, et en production depuis ; V2 acceptée le 2027-01-01 pour la préprod, dans la partie décrite par `docs/superpowers/plans/2027-01-01-paie-rh-b-dossier-legal.md` ; le reste de V2 et les vagues V3 à V6, qui demandent une migration, attendent son accord
- **Auteur** : Claude Code + ultra3omda
- **Approche proposée** : un moteur de paie qui ne fait que calculer, en millimes entiers, à partir de
  valeurs légales datées ; une fiche émise qui ne change plus ; des ajouts de base de données tous
  facultatifs ; sept vagues, une PR chacune vers `fatma`.
- **Documents liés** :
  - `docs/superpowers/specs/2026-05-29-t2c-hr-payroll-design.md` : module actuel, calcul légal reporté (§4.4)
  - `docs/payroll/droit-applicable-tunisie.md` : valeurs légales datées, textes, sources, points à trancher
  - `docs/adr/0018-money-rules.md` : règles de l'argent, reprises pour le paiement des salaires
  - `design-system/klasso/pages/ressources-humaines.md` : fiche de vue des écrans

> Ce document ne fixe aucune valeur légale : elles sont dans le document du droit applicable, avec leur
> source. Sa colonne « Ce que Klasso en fait » dit un usage prévu ; ce qui sera construit est décrit ici.

---

## 1. Objectif

Une école tient sa vraie paie et son vrai dossier du personnel dans Klasso :

1. une fiche de paie qui porte les mentions de l'article 143 du Code du travail, où la CNSS, l'impôt sur le
   revenu (IRPP) et la contribution sociale de solidarité (CSS) suivent des valeurs légales datées ;
2. des contrats qui suivent la loi n° 2025-9 du 21 mai 2025 ;
3. des congés qui suivent le Code du travail et la loi n° 2024-44 du 12 août 2024 ;
4. les états dont son comptable a besoin.

**Pourquoi maintenant.** Le propriétaire a demandé le 2026-12-31 de pousser le produit aussi loin que
possible avant son lancement commercial, et a nommé la paie, la RH, les contrats et les congés comme non
conformes. T2c avait reporté le calcul légal : la fiche dit elle-même qu'elle « ne remplace pas la
déclaration légale », alors que la page publique annonce des « fiches de paie » dans chaque formule.

**Hors programme.** Le pointage du personnel (les heures, supplémentaires comprises, se saisissent) ; les
fichiers de virement propres à chaque banque ; le fichier XML de TEJ, tant que le format du certificat de
salaire n'a pas été lu ; l'export comptable ; les grilles de salaires des deux conventions sectorielles,
introuvables dans un texte officiel (les éléments de paie restent réglables) ; les cotisations prises en
charge par l'État et le régime complémentaire de retraite ; le salarié aussi parent d'élève (§2.2).

## 2. Constat

Source : l'audit du code du 2026-12-31 (relevé `hr-map.json` de la session, hors dépôt), dont chaque défaut a
été relu par un second lecteur. Il décrit le code d'avant V0 ; les identifiants sont ceux du relevé.

### 2.1 Ce que faisait le module à l'audit

- **Contrats** (`apps/api/src/hr/contracts.service.ts`) : type, dates, salaire mensuel, heures par
  semaine, notes ; chaque changement laisse une trace. Le type ne commande aucune règle : un contrat est
  un montant mensuel avec une étiquette.
- **Congés** (`leaves.service.ts`) : demande, réponse unique, annulation, quatre sortes, avis en quatre
  langues ; 24 jours calendaires par année civile pour tous (`ANNUAL_LEAVE_ALLOWANCE_DAYS`). Un congé
  accordé ne change ni la fiche de paie ni l'emploi du temps.
- **Paie** (`payroll.service.ts`, `payslip-totals.ts`) : une fiche par personne et par mois ; le salaire
  de base est recopié du « contrat du mois » (`contract-in-force.ts`), les gains et les retenues sont
  saisis à la main. Calcul exact au millime, émission, annulation avec motif, PDF en français.
- **Dossier et droits** : un salarié est un compte (`User` de rôle `TEACHER` ou `STAFF` : prénom, nom, adresse
  e-mail) ; l'école employeur, un nom, une adresse, un téléphone et un matricule fiscal. La direction gère
  tout et lit tous les salaires ; le salarié lit son dossier (`/mon-dossier`, `manage/my-file`).

Ce socle tient (séparation des écoles, verrous, traces, tests e2e, quatre langues) : le programme
construit dessus. Il lui manque ce que demande le §3 : un calcul légal, l'identité légale du salarié et de
l'employeur, un salaire daté, des congés en jours ouvrables, un paiement, des états, des droits séparés.

### 2.2 Défauts vérifiés

59 défauts relevés, tous retenus par la vérification (53 confirmés, 6 en partie), et 29 trouvés pendant
la vérification. Plusieurs décrivent le même fait vu de l'API, du site ou du téléphone.
Sans marque : confirmé ; « (en partie) » : confirmé en partie ; † : trouvé à la vérification.

| Thème                        | Ce qui ne va pas pour l'école                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Défauts (`hr-map.json`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Vagues                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Salaire du mois              | Quand deux contrats courent le même mois, la fiche part du dernier commencé et ignore l'autre. Une augmentation saisie en corrigeant le contrat s'applique aux mois passés préparés ensuite. Un mois travaillé un seul jour est payé en entier. Une fiche peut être émise pour un mois à venir, ou après un changement du contrat, sans avertissement.                                                                                                                          | `contracts-overlap`, `payslip-base-last-started-contract`, `salary-change-rewrites-past`, `payslip-past-month-current-salary`, `payslip-salary-edit-is-retroactive`†, `partial-month-full-salary`†, `payslip-partial-month-paid-in-full`†, `payslip-partial-month-full-salary`†, `payslip-issued-from-stale-draft`, `payslip-any-month-accepted`, `payslip-future-month`                                                                                                                                                                                | V0, V2, V3                     |
| Fin de contrat et départ     | Un salarié qui ferme son propre compte met fin à son contrat, et la direction n'en est pas prévenue. Le jour où un contrat clos s'est arrêté se déduit de la date de sa dernière modification. L'état d'un contrat s'écrit sans contrôle de ses dates, et son type n'entraîne aucune règle : un CDD sans terme est accepté. Fermer un compte ne dit pas tout ce qui s'arrête.                                                                                                   | `self-delete-ends-contract`, `self-closed-account-ends-contract`, `own-account-removal-ends-contract`, `payslip-self-closed-account-ends-contract`†, `ended-contract-updatedat` (en partie), `payslip-ended-contract-end-is-updatedat` (en partie), `status-writable` (en partie), `contract-type-unchecked` (en partie), `contract-type-unchecked-term`†, `teacher-closing-text`, `account-closing-says-less-on-phone`†, `create-vs-closing-race`                                                                                                      | V0, V2                         |
| Ce qui est émis              | Une fiche émise s'imprime avec le nom que portent aujourd'hui la personne et l'école, non avec ceux du jour de l'émission. Une fiche annulée disparaît pour le salarié dès que le mois est préparé de nouveau, et pour tous si ce brouillon est supprimé. Le PDF ne porte ni adresse ni identifiant, et le dossier n'a nulle part où les garder.                                                                                                                                | `payslip-identity-not-frozen`, `payslip-cancelled-version-vanishes`, `payslip-cancelled-hidden-after-regenerate`, `cancelled-payslip-vanishes-on-regenerate`, `payslip-pdf-no-identifiers`†, `staff-file-lacks-legal-identifiers`†, `payslip-pdf-no-store-lost-on-web`                                                                                                                                                                                                                                                                                  | V0, V2, V3                     |
| Qui peut être payé           | Seul un compte ouvert d'enseignant ou de personnel peut avoir un contrat et une fiche : ni la direction salariée, ni une personne sans adresse e-mail. Le compte de personnel ouvre aussi les pages du bureau de l'école.                                                                                                                                                                                                                                                       | `director-not-an-employee`†, `payslip-direction-cannot-be-paid`†, `director-cannot-be-on-payroll`†, `direction-not-an-employee`†, `direction-cannot-be-employee`†, `payroll-requires-office-login`†, `employee-needs-sign-in-account`†, `payroll-needs-login-account`†, `employee-parent-needs-two-addresses`                                                                                                                                                                                                                                           | V2 ; le dernier hors programme |
| Congés                       | Deux congés qui se chevauchent sont acceptés et comptés deux fois. Le congé de l'unique directeur ne reçoit jamais de réponse, et le formulaire de la direction est pour elle-même par défaut. Toute date est acceptée. Une demande en attente se perd derrière les congés à venir. Certains changements ne sont annoncés à personne alors que l'écran dit le contraire.                                                                                                        | `leave-overlap-double-count`, `leave-sole-director-never-answered`, `leave-direction-own-request-stuck`, `own-leave-of-single-director-dead-end`†, `leave-direction-form-defaults-to-oneself`†, `leave-for-oneself-when-staff-unreadable`, `leave-no-date-bounds`, `leave-fellow-director-not-staff`, `director-leave-balance-404`, `leave-notices-one-sided`, `leave-cancel-own-notice-text`, `leave-told-when-nobody-is`, `leave-waiting-request-easy-to-lose`†, `leave-old-days-shown-raw` (en partie), `leave-malformed-time-500`, `date-with-time` | V0, V2, V4                     |
| Confidentialité des salaires | Le journal de la plateforme montre à l'équipe Klasso les montants des contrats et des fiches de chaque école. La paie va avec tout le rôle de direction : on ne peut ni la confier seule, ni la retirer à un co-directeur. Des numéros de carte d'identité importés restent dans une référence technique. Le journal ne garde pas les valeurs d'un changement de nom. La politique de confidentialité ne cite pas les données du personnel.                                     | `platform-audit-shows-salaries`, `audit-salaries-platform`, `audit-salaries-platform-console`, `no-payroll-permission`†, `payroll-open-to-every-direction-account`†, `cin-kept-in-external-ref`, `profile-trace-names-every-field`†, `privacy-policy-omits-payroll-data`                                                                                                                                                                                                                                                                                | V0, V2, V6                     |
| Écrans et avis               | Le salarié n'apprend ni l'émission ni l'annulation d'une fiche, et l'écran promet une lecture que celui qui est parti ne peut pas faire. Sur téléphone, « Émettre » reste actif pendant l'ajout d'une ligne, un envoi dont la réponse s'est perdue s'enregistre deux fois, la feuille d'annulation offre deux « Annuler », les dates refusent les chiffres arabes orientaux. Les notes d'un contrat n'existent que sur téléphone ; le téléphone d'un salarié ne se corrige pas. | `payslip-leaver-told-they-can-read`, `payslip-employee-not-told`†, `payslip-events-not-notified`†, `payslip-issue-cancel-not-notified`†, `payslip-issue-during-line-add`, `hr-write-resent-after-lost-answer`, `payslip-cancel-two-cancel-buttons`, `dates-refuse-eastern-arabic-digits`, `who-left-masculine`†, `notes-web-missing`, `contract-notes-web-missing`, `contract-notes-phone-only`, `contract-notes-mobile-only`, `teacher-phone-cannot-be-corrected`, `hr-pages-mislead-other-roles`                                                      | V0, V3, V4                     |
| Promesses et liens           | La page publique annonce des « fiches de paie » sans la réserve que la fiche imprime. Les fiches de démonstration portent des lignes « CNSS » et « Impôt » à taux fixes qui ne sont pas un calcul. Une fiche n'est jamais « payée », la paie n'apparaît ni dans les dépenses ni dans la caisse, et rien ne sort le dossier du personnel de Klasso. Trois guides disent plus que le produit.                                                                                     | `landing-implies-payroll`, `demo-payslip-made-up-tax` (en partie), `demo-staff-file-misleads`, `payslip-never-paid-no-finance-link`†, `no-hr-export-despite-terms`†, `demo-guide-staff-till`, `roadmap-overstates-hr`, `landing-ar-payslip-word`                                                                                                                                                                                                                                                                                                        | V0, V3, V5                     |

## 3. Ce que demande le droit

Les valeurs, leurs dates d'effet, leurs textes et leurs sources sont dans
`docs/payroll/droit-applicable-tunisie.md`. Cette section dit seulement ce que le produit doit savoir faire.

**Limite du relevé.** Il a été fait le 2026-12-31 à partir d'extraits de recherche : aucun texte officiel
n'a pu être ouvert en entier. Une vérification indépendante a rendu un avis sur chaque point : recoupé,
corrigé (l'énoncé corrigé remplace le premier) ou non recoupé, souvent faute de budget de recherche. Une
seconde, le 2027-01-01, a repris 41 de ces derniers : 31 recoupés, 1 corrigé, 9 toujours sans preuve.
« Recoupé » ne veut pas dire lu sur le texte officiel : c'est pourquoi le comptable valide la table (§4.1).

**Recoupé.**

- **Cotisations sociales.** Le personnel relève du régime des salariés non agricoles de la CNSS. La
  retenue du salarié (9,68 %) et la part de l'employeur (17,07 %) portent sur tous les éléments du salaire,
  hors quelques exclusions plafonnées, sans plafond, en 2026 comme en 2027. Elles comprennent depuis
  janvier 2025 le fonds d'assurance contre la perte d'emploi, que le site de la CNSS n'affiche pas encore.
  La cotisation d'accidents du travail est à la charge du seul employeur.
- **Impôt sur le revenu.** Le barème du 1er janvier 2025 n'est changé ni par la loi de finances 2026 ni par
  celle de 2027 (loi n° 2026-22). Le salaire imposable est le brut, moins les cotisations sociales
  obligatoires, un forfait plafonné de frais professionnels et, sur justificatif, les déductions de chef de
  famille et d'enfants (à charge, étudiants, infirmes). La retenue du mois est l'impôt de l'année divisé par
  le nombre de paies ; sur une prime, la retenue est la différence entre l'impôt de l'année avec et sans elle.
  Du vacataire dont l'emploi principal est ailleurs, l'école retient 15 % du total, en acompte sur son impôt.
- **CSS et salaire minimum.** La CSS est d'un demi-point pour les salaires payés en 2026, d'un point dès
  la paie de janvier 2027 ; son taux suit la date du paiement, et elle n'est pas due sous un seuil de
  revenu annuel net. Le décret n° 2026-67 fixe le SMIG de 2026, 2027 et 2028, pour 48 et pour 40 heures ;
  il se juge sur la rémunération totale, non sur le salaire de base.
- **Fiche de paie.** À chaque paiement, l'article 143 demande : nom et adresse de l'employeur, numéro sous
  lequel il cotise à la CNSS, nom et emploi ou qualification du salarié, période et heures ou jours payés
  (détail des heures et taux de base vus par une seule vérification), primes, brut, nature et montant de
  chaque retenue, net versé, date du paiement. L'article 144 les fait recopier dans un livre signé du salarié.
- **Contrats (loi n° 2025-9).** Le contrat est à durée indéterminée par défaut. Le contrat à durée
  déterminée n'est permis que dans trois cas, par écrit, avec sa durée et son cas, sans période d'essai ;
  sans l'un d'eux, ou poursuivi après son terme, il est à durée indéterminée. La période d'essai dure six
  mois au plus, se renouvelle une fois, et l'on y met fin par un écrit quinze jours avant son terme.
- **Congés.** Un jour par mois de travail effectif, avec un plafond ; davantage avant 18 ans, de 18 à 20
  ans et avec l'ancienneté ; l'année civile pour référence ; le repos hebdomadaire et les jours fériés
  légaux ne comptent pas ; un registre des congés signé (article 130) ; une indemnité pour le congé non pris
  à la rupture. La loi n° 2024-44 fixe les congés prénatal, de maternité et de paternité, qui ouvrent droit
  dans le privé à une indemnité et non au salaire. En maladie, la caisse indemnise après un délai de carence.
- **États.** Déclaration trimestrielle des salaires à la CNSS ; déclaration annuelle de l'employeur au plus
  tard le 30 avril, avec son Annexe I ; certificat annuel de retenue remis à chaque salarié ; taxe de
  formation professionnelle (TFP) et FOPROLOS, dus par une école privée selon une position de l'administration
  de 2010, déclarés chaque mois ; certificats de retenue dressés sur la plateforme TEJ.

**Non recoupé ou non établi**, à trancher avant la vague qui s'en sert (liste complète et questions pour
l'expert-comptable dans le document du droit applicable) :

- le taux d'accidents du travail d'une école (on prend celui que la CNSS a notifié) et la ligne du fonds
  d'assurance contre la perte d'emploi sur la déclaration ;
- l'année incomplète (pratique de cabinets, non lue sur un texte), la régularisation de fin d'année,
  l'arrondi, le rappel d'une année passée, les pièces des déductions d'enfants ;
- les cotisations de l'enseignant payé à l'heure qui relève déjà de la caisse du secteur public, et le barème
  pour celui dont l'école est l'emploi principal, lu dans le texte sans exemple officiel ;
- le propriétaire exploitant ou le gérant non salarié : d'après une seule recherche, il relève d'un autre
  régime, sans fiche à retenue de la CNSS ni ligne dans la déclaration trimestrielle ;
- les exceptions à la TFP et au FOPROLOS ; les grilles, primes, congés et jours fériés des deux conventions ;
  le salaire en maladie, le report des congés, les événements familiaux, l'indemnité de paternité ;
- le certificat de travail et le solde de tout compte ; la conservation des fiches ; le remplissage du fichier
  « DS » (zones recoupées, document non ouvert), l'édition de l'Annexe I, le certificat de salaire sur TEJ.

## 4. Décisions proposées

### 4.1 Principes

1. **Une valeur légale est une donnée datée, avec sa source.** Jamais une constante dans un calcul. Elles
   vivent dans `packages/shared/src/payroll/legal/`, se choisissent par la date du paiement ou par la période
   de paie selon la valeur, et un test fige chaque exemple publié.
2. **Le moteur ne fait que calculer, en millimes entiers** : une fonction de `packages/shared` qui ne lit
   ni n'écrit rien. L'API calcule ; le site et le téléphone affichent.
3. **Ce qui est émis est figé.** Une fiche émise garde tout son contenu (identité de l'employeur et du
   salarié, chaque ligne avec sa base, son taux et son montant, version des règles) et s'imprime à partir
   de lui. Une version annulée reste lisible.
4. **Tout changement de la base est un ajout facultatif.** Contrats, congés et fiches existants continuent de
   fonctionner ; une école passe aux fiches calculées quand son identité d'employeur est complète.
5. **Le comptable du propriétaire valide la table des valeurs légales** avant la première vraie fiche.
6. **Les salaires restent hors des journaux techniques et de la console de la plateforme** ; la paie est un
   droit donné à des comptes choisis.

### 4.2 Choix de structure

| Sujet                         | Choix proposé                                                                                                                                                                                                                                                                    | Écarté, et pourquoi                                                                                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Où vivent les valeurs légales | Fichiers datés du dépôt, relus en PR et couverts par des tests                                                                                                                                                                                                                   | Table en base modifiable depuis la console : une valeur changerait sans test ni relecture                                                                                                  |
| Où s'exécute le calcul        | Fonction de `@ecole-saas/shared` qui ne lit ni n'écrit rien, appelée par l'API seule                                                                                                                                                                                             | Calcul dans `PayrollService` : ni les données de démonstration ni un simulateur ne pourraient le réutiliser. Calcul refait à l'écran : deux résultats possibles                            |
| Nombres                       | Millimes entiers et taux en dix-millièmes dans le moteur ; les colonnes restent en `Decimal(10,3)`                                                                                                                                                                               | Nombres à virgule : erreurs d'arrondi                                                                                                                                                      |
| Le salarié                    | Il reste un `User`, comme l'a décidé T2c ; sa fiche légale est une table à part, `EmployeeFile` ; la direction peut être salariée ; le personnel sans accès est un compte qui ne se connecte pas, à l'adresse non distribuable de `packages/shared/src/undeliverable-address.ts` | Une entité « employé » séparée du compte : plus juste, mais elle déplace contrats, congés, fiches, export de ses données et séparation des écoles, un risque trop grand avant le lancement |
| L'employeur                   | Table `EmployerProfile`, une par école ; adresse, téléphone et matricule fiscal restent sur `Tenant`, où `LetterheadService` les lit déjà                                                                                                                                        | Colonnes sur `Tenant` : cette table n'a ni le filtre automatique ni la politique par école des autres, et la console de la plateforme la lit en entier                                     |
| Augmentation                  | `ContractSalaryStep` : un salaire avec son jour d'effet                                                                                                                                                                                                                          | Un nouveau contrat à chaque augmentation (état actuel : deux contrats « en cours ») ; corriger le montant (réécrit le passé)                                                               |
| Fiche annulée                 | Le contenu figé de la version annulée est gardé dans `PayslipVersion` ; la ligne du mois sert à la remplaçante, comme aujourd'hui                                                                                                                                                | Une ligne par version : il faudrait retirer l'index unique actuel, ce qui n'est pas un ajout, et Prisma ne décrit pas un index partiel                                                     |
| Éléments de paie              | Catalogue par école (`PayItemType`) : chaque élément dit s'il est soumis à la CNSS et s'il est imposable                                                                                                                                                                         | Liste nationale écrite dans le code : les grilles et primes des conventions n'ont pas été trouvées                                                                                         |
| Passage au calcul             | L'école choisit le mois à partir duquel ses fiches sont calculées ; avant ce mois elles restent saisies, avec leur mention actuelle                                                                                                                                              | Bascule de toutes les écoles à la mise en production : des fiches sans numéro d'employeur                                                                                                  |
| Jours de congé                | Jours ouvrables comptés puis figés à l'approbation                                                                                                                                                                                                                               | Recalcul à chaque lecture : un changement de règle ou de calendrier réécrirait le passé                                                                                                    |
| Droits                        | `UserCapability` (paie, RH), donnée compte par compte                                                                                                                                                                                                                            | Des rôles seuls : un compte n'a qu'un rôle, et un co-directeur resterait lecteur des salaires                                                                                              |
| Déclarations                  | Des états lisibles d'abord ; chaque fichier à déposer après lecture de son tracé officiel                                                                                                                                                                                        | Tous les fichiers d'emblée : aucun des trois tracés n'a été lu sur son document officiel                                                                                                   |

## 5. Données

**Règle commune.** Toute nouvelle table porte un `tenantId`, entre dans `TENANT_SCOPED_MODELS`
(`apps/api/src/common/prisma/tenant.extension.ts`, gardé par `tenant-scoped-models.spec.ts`), reçoit son
test dans `apps/api/test/multi-tenant-isolation.e2e-spec.ts` et sa politique `tenant_isolation` dans sa
migration, comme `20261224100000_invoice_numbers` (vérifié par `rls-coverage.e2e-spec.ts`). Une colonne
qui nomme une personne entre dans `PEOPLE_IN_THE_SCHEMA` (`users/export/what-it-holds.ts`) et dans
`readOwnEmployment` (`hr/own-employment.ts`), pour que l'export de ses données la contienne. Numéros
d'identité et RIB sont nommés, jamais écrits, dans les traces (`describeChanges`, option `hide`) et masqués
dans `common/logger/http-log.ts`. Toute colonne ajoutée est facultative ; chaque migration est listée pour
accord avant `prisma migrate`.

| Migration (vague) | Table ou colonnes                                                          | Contenu                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A (V2)            | `EmployeeFile`, nouvelle, une par personne                                 | numéro de carte d'identité, numéro CNSS, identité telle que sur la carte d'assuré, date de naissance, date d'embauche, emploi, catégorie, chef de famille, enfants à charge, enfants étudiants, enfants infirmes, date de réception des pièces de ces déductions, mode de paiement, RIB, adresse, régime fiscal (barème, ou 15 % pour qui a son emploi principal ailleurs) |
| A                 | `EmployerProfile`, nouvelle, une par école                                 | raison sociale, numéro d'employeur CNSS et code d'exploitation, taux d'accidents du travail notifié par la CNSS, régime de 40 ou 48 heures, convention sectorielle, assujettie ou non à la TFP et au FOPROLOS, jour de paie, représentant légal, jours de repos hebdomadaire, mois du passage aux fiches calculées                                                         |
| A                 | `EmploymentContract`, colonnes                                             | emploi, catégorie, cas légal d'un contrat à durée déterminée (les trois cas de l'article 6-4), fin de la période d'essai et son renouvellement, base de paie mensuelle ou horaire avec son taux horaire, jour réel et motif de la fin                                                                                                                                      |
| A                 | `ContractSalaryStep`, nouvelle                                             | un salaire (ou un taux horaire) et son jour d'effet                                                                                                                                                                                                                                                                                                                        |
| A                 | `User`, colonne                                                            | marque « sans accès à Klasso »                                                                                                                                                                                                                                                                                                                                             |
| B (V3)            | `PayItemType`, nouvelle, catalogue par école ; `ContractPayItem`, nouvelle | indemnités, primes, retenues, chacune soumise ou non à la CNSS, imposable ou non ; éléments récurrents d'un contrat, avec leurs dates                                                                                                                                                                                                                                      |
| B                 | `Payslip`, colonnes                                                        | numéro, date, mode et référence du paiement, version des règles, contenu figé, bases et montants calculés (base CNSS, CNSS du salarié, salaire imposable, IRPP, CSS, CNSS de l'employeur, accidents du travail, TFP, FOPROLOS), jours travaillés                                                                                                                           |
| B                 | `PayslipComponent`, colonnes                                               | code, origine (calculée ou saisie), base, taux, soumise à la CNSS, imposable                                                                                                                                                                                                                                                                                               |
| B                 | `PayslipVersion`, nouvelle ; `PayslipCounter`, nouvelle                    | versions annulées gardées entières ; dernier numéro de l'année, sans trou, sur le modèle d'`InvoiceCounter`                                                                                                                                                                                                                                                                |
| C (V4)            | `LeavePolicy`, nouvelle, une par école                                     | jours acquis par mois, plafond annuel en jours ouvrables, ancienneté, jours de repos hebdomadaire                                                                                                                                                                                                                                                                          |
| C                 | `LeaveType`, valeurs ; `LeaveRequest`, colonnes                            | maternité, prénatal, paternité, événement familial, accident du travail ; jours ouvrables figés à l'approbation, pièce justificative en stockage privé                                                                                                                                                                                                                     |
| D (V5)            | `Expense`, colonne                                                         | mois de paie que la dépense règle                                                                                                                                                                                                                                                                                                                                          |
| E (V6)            | `UserCapability`, nouvelle                                                 | compte, droit (paie ou RH), qui l'a donné et quand                                                                                                                                                                                                                                                                                                                         |

Rien n'est supprimé ni renommé, et l'index unique de `Payslip` reste. Trois reprises de données seulement :
le jour réel de fin des contrats déjà clos et les références d'import nettoyées (V2), puis les deux droits
donnés à chaque compte de direction existant (V6), pour que rien ne change tant que l'école ne décide pas.

## 6. Le moteur

**Où il se branche.** Le moteur et ses valeurs vivent dans `packages/shared/src/payroll/`. L'API l'appelle
dans `PayrollService.generate()` et `save()` (`apps/api/src/hr/payroll.service.ts`) ; `computePayslipTotals`
(`payslip-totals.ts`) reste l'additionneur des fiches saisies. `contractForMonth` (`contract-in-force.ts`)
ne rend plus un contrat mais les segments datés du mois : un par contrat et par palier de salaire.

**Entrées.** Le moteur ne lit rien, on lui donne tout : le mois de paie et la date du paiement, avec leurs
valeurs légales ; l'employeur (régime horaire, taux d'accidents du travail, assujettissement à la TFP et au
FOPROLOS) ; le salarié (régime fiscal, chef de famille ou non, enfants à charge, étudiants, infirmes) ; les
segments du mois (jours couverts, salaire mensuel ou taux horaire et heures) ; les éléments de paie,
récurrents et saisis, avec leurs deux marques ; dès V4, les absences qui changent la paie.

**Étapes, dans l'ordre.**

1. Salaire de base : chaque segment au prorata des jours qu'il couvre, ou heures × taux horaire.
2. Gains, retenues d'absence : éléments récurrents ou saisis, heures supplémentaires à part, jours non payés.
3. Brut : salaire de base et gains, moins les retenues d'absence.
4. Base CNSS : éléments soumis. CNSS du salarié : base × taux, le fonds de perte d'emploi sur sa ligne.
5. Salaire imposable du mois : éléments imposables moins la CNSS du salarié.
6. Revenu net imposable de l'année : le salaire imposable régulier du mois multiplié par le nombre de
   paies, moins les frais professionnels, moins les déductions de famille.
7. IRPP : barème appliqué à ce revenu, divisé par le nombre de paies. Sur un élément exceptionnel (prime,
   treizième mois), la retenue est la différence entre l'impôt de l'année avec et sans lui.
8. CSS : son taux, choisi par la date du paiement, sur le même revenu, divisée de même ; nulle sous le seuil.
9. Régime de 15 % : retenue sur le montant total, sans barème ni déduction.
10. Net à payer : brut moins la CNSS du salarié, l'IRPP, la CSS et les autres retenues saisies.
11. Charges de l'employeur, hors du net : sa CNSS, accidents du travail, TFP et FOPROLOS s'il les doit.
12. Avertissements, sans blocage : rémunération totale sous le SMIG du régime, mois que le contrat ne
    couvre pas en entier, numéro CNSS du salarié manquant.

L'année incomplète (étape 6), le rappel d'une année passée (étape 7) et les cotisations du régime de 15 %
(étape 9) ne sont pas recoupés (§3) : le comptable les tranche avant qu'une école réelle s'en serve.

**Arrondi.** Les montants sont des millimes entiers et les taux des dix-millièmes entiers. Un montant
calculé est arrondi au millime le plus proche quand il devient une ligne ; les totaux sont des sommes de
lignes ; l'impôt et la CSS se calculent sur l'année puis se divisent. Aucun texte ne fixe l'arrondi : cette
règle retrouve les deux exemples du relevé, que les tests figent (un brut de 2 000,000 dinars en 2026, au
millime ; un brut de 1 575,000 dinars en janvier 2027, au centime, seule précision publiée).

**Ce qui est figé.** `issue()` recalcule une dernière fois : si un montant a changé depuis le brouillon lu,
l'émission est refusée. Sinon elle prend le numéro (`PayslipCounter`, sur le modèle de `takeInvoiceNumbers`),
exige les mentions de l'article 143 et la date du paiement, puis écrit le contenu figé : identités de
l'employeur (`LetterheadService`, `EmployerProfile`) et du salarié (`EmployeeFile`), période, lignes, bases,
totaux, charges de l'employeur, version des règles. `PayslipReader.print()` et `toPayslipPage` lisent ce
contenu, non plus le compte ni l'école du jour. À l'annulation, il passe dans `PayslipVersion`.

**Ajouter une loi de finances.** Un nouveau fichier daté dans `legal/`, qui ne contient que ce qui change :
chaque valeur avec son texte, sa source, son jour d'effet, son critère et son état. Avec lui : ses exemples
publiés en tests, la version des règles augmentée, une ligne dans le document du droit applicable, la
validation du comptable, une PR vers `fatma`. Les fiches émises ne bougent pas ; un brouillon est recalculé.

## 7. Écrans

Chaque écran passe par la compétence `frontend-design` et le système V8 (`design-system/klasso/MASTER.md`,
fiche `pages/ressources-humaines.md`, mise à jour à chaque vague). Quatre langues, aucun texte en dur ;
chaque refus a son code et sa phrase dans les quatre fichiers de `packages/shared/src/refusals/`. Le PDF
existe en français et en arabe (`PDF_LANGUAGE` cesse d'être une constante, site et téléphone).

| Écran existant                                                                                                              | Ce qui change                                                                                                                                                                                                                                                                                                                                                | Vagues  |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| Site, `/hr`, onglet Personnel (`components/hr/staff-section.tsx`, `staff-dialogs.tsx`)                                      | Il devient le registre de tous ceux que l'école paie : enseignants, personnel, direction, personnel sans accès. La ligne ouvre la fiche légale. « Ajouter » demande « avec ou sans accès à Klasso ». Le départ est un acte daté et motivé, distinct de la fermeture du compte.                                                                               | V2      |
| Onglet Contrats (`contracts-section.tsx`, `contract-dialogs.tsx`, `crud/employment-contract-form.tsx`)                      | Notes visibles. Emploi, catégorie, cas du CDD, période d'essai, base mensuelle ou horaire. « Augmentation à compter du… » remplace la correction du montant. « Clôturer » demande le jour et le motif. Alerte avant un terme ou une fin d'essai.                                                                                                             | V0, V2  |
| Onglet Congés (`leaves-section.tsx`, `leave-questions.tsx`, `crud/leave-request-form.tsx`)                                  | Demandes en attente en tête, « Pour » sans valeur par défaut. Puis : jours ouvrables, sortes de congé, pièce jointe, solde acquis et pris, registre à imprimer.                                                                                                                                                                                              | V0, V4  |
| Onglet Fiches de paie (`payroll-section.tsx`, `payslip-window.tsx`, `payslip-sheet.tsx`, `crud/payslip-component-form.tsx`) | Filtre par mois et « Préparer la paie du mois » pour tout le personnel. Lignes calculées non retirables, avec base et taux ; lignes saisies choisies dans le catalogue. Charges de l'employeur. Émission avec la date du paiement, puis « Enregistrer le paiement ». Versions annulées toujours lisibles.                                                    | V3      |
| Nouvel onglet États et documents                                                                                            | Journal et livre de paie, état CNSS, état fiscal du mois, certificats, liste de virement, certificat de travail, solde de tout compte.                                                                                                                                                                                                                       | V5      |
| Paramètres de l'établissement (`settings/establishment/school-contact.tsx`)                                                 | Section « Employeur », avec la liste de ce qui manque avant le passage aux fiches calculées. Catalogue des éléments de paie, règles de congé, droits de paie et de RH.                                                                                                                                                                                       | V2 à V6 |
| Accueil de la direction (`lib/dashboard/to-do-items.ts`, `day-in-words.ts`)                                                 | Congés à traiter, fiches du mois à émettre, termes proches.                                                                                                                                                                                                                                                                                                  | V3, V4  |
| Console Klasso (`admin/audit/audit-table.tsx`)                                                                              | Plus aucun montant de paie.                                                                                                                                                                                                                                                                                                                                  | V0      |
| Site, `/mon-dossier` (`my-contract.tsx`, `my-leaves.tsx`, `my-payslips.tsx`)                                                | Sa fiche légale en lecture. Congés en jours ouvrables, avec le solde acquis. Fiches avec toutes leurs versions, PDF en français ou en arabe, certificat annuel. Ouvert à la direction salariée.                                                                                                                                                              | V2 à V5 |
| Téléphone, `manage/hr.tsx` (`contracts-tab.tsx`, `leaves-tab.tsx`, `payslips-tab.tsx`, `payslip-window.tsx`)                | Corrections de V0. Mêmes champs de contrat. Répondre aux congés. Lire une fiche calculée (`payslip-details.tsx`), l'émettre, enregistrer son paiement. La fiche légale des salariés, la préparation de la paie du mois, l'identité de l'employeur, le catalogue et les états restent sur le site.                                                            | V0 à V4 |
| Téléphone, `manage/my-file.tsx` (`my-leaves.tsx`, `my-payslips.tsx`, `my-contracts.tsx`)                                    | Comme `/mon-dossier`. Un avis d'émission ou d'annulation ouvre l'onglet des fiches (`lib/notifications/routes.ts`) ; le PDF s'ouvre par `openDocument`. Une pièce justificative se joint depuis le site : le téléphone n'a pas de sélecteur de fichiers, et en ajouter un demande une bibliothèque native (accord à part, nouvelle version pour les stores). | V0 à V5 |

## 8. Vagues

Une PR par vague vers `fatma`, avec ses tests : moteur dans `packages/shared`, e2e de l'API dans
`apps/api/test/` (aide `test/support/payroll.ts`), écrans du site et du téléphone, isolation de chaque
nouvelle table. Chaque migration est listée pour accord. En fin de vague : récapitulatif, puis arrêt.

### V0 — Corrections sans migration

- **Contrats et départ.** Chevauchement refusé, en proposant de clore le précédent la veille ; un nouveau CDD
  a un terme ; contrat du mois choisi sans hasard ; verrou par personne (`waitForTurn`) partagé avec
  `closeStaffFile` ; `status` retiré de la correction ; date mal formée refusée ; notes sur le site ; la
  correction d'un salaire prévient que les mois non émis le prendront. Fermer son propre compte ne met plus
  fin au contrat, et la direction est prévenue ; les textes de fermeture disent tout, site et téléphone.
- **Paie.** Mois à venir refusé ; brouillon qui signale un mois incomplet ; avis au salarié à l'émission
  et à l'annulation, sans montant (`HrNotices`, `notifications/delivery/notice.ts`), et phrase juste pour
  une personne partie ; en-tête `no-store` du PDF gardé par le mandataire du site ; sur téléphone,
  « Émettre » et « Supprimer » inactifs pendant un changement, « Retour » au lieu du second « Annuler ».
- **Congés.** Deux congés d'une personne le même jour refusés, et chaque jour compté une fois ; durée et
  horizon bornés ; « Pour » sans valeur par défaut ; demandes en attente en tête ; phrases d'avis justes,
  retrait annoncé ; jours lus comme ceux des contrats.
- **Confidentialité et divers.** Montants masqués dans le journal de la plateforme (`toEntry`,
  `apps/api/src/admin/audit.service.ts`) ; changement de nom tracé avec ses valeurs ; téléphone d'un
  salarié corrigible ; chiffres arabes orientaux dans les dates ; « (parti) » sans accord ; page `/hr` pour
  les autres rôles ; mot arabe de la page publique ; trois guides corrigés (`docs/roadmap.md`,
  `docs/demo-scenarios.md`, `docs/migration/AUDIT_KLASSO_VS_EDUCAKIDS.md`).

### V1 — Moteur légal et valeurs datées

Le moteur et les fichiers de valeurs du 1er janvier 2025 (barème, CNSS, CSS), 2026 (SMIG, CSS prorogée), 2027
(SMIG, CSS revenue à un point) et 2028 (SMIG déjà fixé), chacune avec sa source et son état. Rien n'est
branché. La table des valeurs s'imprime pour le comptable. En option, hors des décisions de départ (§12) : un
simulateur dans l'onglet Fiches de paie, qui calcule les lignes d'un brut sans rien enregistrer.

### V2 — Dossier légal

- **Dossier.** `EmployeeFile` et `EmployerProfile`, avec leurs écrans. Personnel sans accès : la connexion
  et la réinitialisation du mot de passe respectent la marque, aucun e-mail ne part. Direction salariée, si
  elle a un contrat de travail et non le statut de propriétaire ou de gérant non salarié (§3) :
  `assertEmployee` (`apps/api/src/hr/employee.ts`), `useEmployees` du site et du téléphone, `/mon-dossier`.
- **Contrat selon la loi de 2025.** Un nouveau CDD exige l'un des trois cas, avec son terme, et refuse une
  période d'essai ; celle-ci dure six mois au plus, renouvelable une fois, avec une alerte avant son terme ;
  un temps partiel dit sa durée. Un contrat existant n'est jamais refusé : il est marqué « à compléter ».
- **Salaires datés et fin de contrat.** `ContractSalaryStep` ; la fin a un jour et un motif (`endedTerms`,
  `closeStaffFile`), et `lastDayOf` lit ce jour au lieu de `updatedAt`. Les références `ek-teacher-` de
  l'import sont nettoyées (`imports/educakids/plan-teachers.ts`).

### V3 — Fiche de paie légale

- **Périmètre.** Moteur branché dans `generate()`, `save()` et `issue()` ; catalogue et éléments récurrents ;
  prorata ; émission figée, numéro, versions annulées toujours lisibles par le salarié ; paiement ; paie du
  mois pour tout le personnel. PDF légal en français et en arabe (`templates/payslip-document.tsx`,
  `payslip-page.ts`) : la mention actuelle (`LEGAL_NOTICE`, `hr.payslips.legal`) ne reste que sur les fiches
  saisies. Fiches de démonstration produites par le moteur (`prisma/demo/shared/staff.ts`).
- **Garde.** Une école réelle ne calcule que si son identité d'employeur est complète et si les règles du
  mois portent la validation du comptable ; les écoles de démonstration calculent sans attendre.

### V4 — Congés

- **Périmètre.** `LeavePolicy`, partie des valeurs légales : l'école peut donner plus, jamais moins.
  Acquisition par mois de travail, selon l'âge et l'ancienneté (`computeBalance`). Jours ouvrables hors repos
  hebdomadaire, jours fériés légaux et jours fériés du calendrier de l'école (`SchoolCalendarEvent`), figés à
  l'approbation (`computeLeaveDays`). Sortes de congé, avec leurs durées légales quand elles sont recoupées.
  Pièce justificative en stockage privé, comme `OrganizationContractsService`. Registre des congés à imprimer
  et à signer. Aucun jour non pris n'est effacé tant que le report n'est pas tranché (§3).
- **Directeur unique.** Quand personne d'autre ne peut répondre, son congé est enregistré comme accordé,
  avec sa trace, et l'écran le dit avant l'envoi.
- **Lien avec la paie.** Le congé payé maintient le salaire ; les jours non payés sont retenus ; les jours
  de maladie et ceux que la caisse indemnise ne sont pas payés par l'école, sauf réglage contraire (règle
  non recoupée, §3) ; le jour d'un accident du travail reste à sa charge.

### V5 — États et documents

Journal de paie et livre de paie à imprimer et à signer. État trimestriel de la CNSS, et son fichier « DS »
après lecture du document officiel et passage par le contrôleur de la caisse. État fiscal du mois : IRPP, CSS,
retenues de 15 %, TFP, FOPROLOS. Certificat annuel de retenue et état de l'Annexe I ; son fichier suit la
lecture de l'édition en vigueur. Liste de virement générique. Certificat de travail et solde de tout compte,
avec l'indemnité du congé non pris : contenu à confirmer (§3). Lien avec les dépenses de l'école : une dépense
par mois et par mode de paiement, sans nom ni détail pour le rôle `STAFF` ; le liquide sort de la caisse
ouverte selon l'ADR 0018. Chaque état dit de quelles fiches, et de quelles versions, il est fait.

### V6 — Droits

`UserCapability` : `isHrAdmin` (`apps/api/src/hr/hr-access.ts`) se divise en un droit de paie (montants,
fiches, états, paiement) et un droit de RH (dossier, contrats sans leurs montants, congés). Le journal de
l'école ne montre les montants qu'à qui a le droit de paie (`detailsForSchool`) ; la règle de V0 pour la
console couvre aussi les traces nées depuis. La lecture d'un salaire par un autre que l'intéressé laisse
une trace. Un compte pour le comptable, qui n'ouvre que la paie.

### Migration, tests et recette de chaque vague

| Vague | Migration | Tests propres à la vague                                                                                                                                                                                                                               | À essayer en préprod                                                                                                                                                      |
| ----- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V0    | aucune    | Ceux que l'audit note absents pour ces points ; quatre fichiers de tests existants changent de sens et sont récrits (`employee-departure`, `payslips`, `hr` et `leave-requests`, en `.e2e-spec.ts`)                                                    | Créer un second contrat pour une personne qui en a un ; demander deux congés le même jour ; émettre une fiche et lire l'avis du salarié ; ouvrir le journal de la console |
| V1    | aucune    | Les deux exemples publiés ; bords de chaque tranche ; plafond des frais professionnels ; seuil de la CSS et changement de taux entre un paiement du 31 décembre 2026 et un du 1er janvier 2027 ; régime de 15 % ; prorata ; aucune opération à virgule | Rien à l'écran sans le simulateur : la table des valeurs, à remettre au comptable ; avec lui, un brut à comparer avec une de ses fiches                                   |
| V2    | A         | Un mois passé garde son salaire après une augmentation ; règles du CDD et de la période d'essai ; compte sans accès refusé à la connexion ; export de ses données ; aucun identifiant dans les traces                                                  | Remplir l'identité de l'employeur ; ajouter la cuisinière sans accès ; donner un contrat à la directrice ; saisir une augmentation au 1er du mois prochain                |
| V3    | B         | Fiche émise imprimée à l'identique après un changement de nom, d'école ou de contrat ; annuler puis remplacer, lu par le salarié ; numéros sans trou sous concurrence ; brouillon périmé refusé                                                        | Préparer la paie du mois, émettre, annuler, remplacer ; lire les deux versions en tant que salarié ; ouvrir le PDF en arabe                                               |
| V4    | C         | Acquisition d'une année incomplète ; repos et jours fériés hors du compte ; directeur unique ; retenue sur la fiche du mois                                                                                                                            | Demander un congé du jeudi au lundi et lire le nombre de jours ; joindre un certificat ; voir la retenue d'un congé sans solde sur la fiche du mois                       |
| V5    | D         | Totaux d'un état égaux à la somme des fiches ; nom et règles du fichier « DS » ; caisse et dépense écrites ensemble ; un compte `STAFF` ne lit aucun salaire dans les dépenses                                                                         | Sortir les états d'un trimestre de démonstration et les donner au comptable                                                                                               |
| V6    | E         | Chaque route de paie refusée sans le droit ; un co-directeur sans droit ne lit aucun montant, ni dans les contrats ni dans le journal ; le dernier détenteur du droit ne peut pas le perdre                                                            | Retirer la paie à un co-directeur ; donner la paie seule au comptable                                                                                                     |

## 9. Ce qui reste au propriétaire

- **Validation du comptable** : la table des valeurs légales sortie en V1, avant la première vraie fiche ;
  et les points non recoupés du §3 qui changent un montant (année incomplète, régularisation de fin
  d'année, arrondi, cotisations du régime de 15 %, prorata d'un mois, pièces des déductions d'enfants).
- **Ce que seules l'école ou la CNSS peuvent dire** : numéro d'employeur et code d'exploitation, taux
  d'accidents du travail notifié, régime de 40 ou 48 heures, jour de paie, jours de repos, exception
  éventuelle à la TFP et au FOPROLOS, statut de la direction (salariée ou non).
- **Convention sectorielle** de chaque école (enseignement privé ; jardins d'enfants et crèches ; aucune)
  et son texte à jour : grilles, primes, jours fériés payés, congés.
- **Tracés officiels** : fichier « DS », édition en vigueur de la déclaration de l'employeur, TEJ ; la
  session n'a pas pu les ouvrir ; le comptable peut les fournir, et V5 se termine par un dépôt d'essai.
- **Avocat** : données du personnel dans la politique de confidentialité avant V2 ; conservation des fiches.
- **Accords à donner** : les migrations A à E et les choix du §12. Après validation : l'ADR 0025, un plan
  par vague dans `docs/superpowers/plans/` (celui de V0 et V1 y est proposé), puis `docs/roadmap.md` et
  `CLAUDE.md` à chaque fin de vague.

## 10. Risques

| Risque                                                                                                       | Parade                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Une valeur légale fausse sur de vraies fiches                                                                | Source et état sur chaque valeur, exemples publiés en tests, validation du comptable exigée par le code, fiche annulable et remplaçable sans perte                                                                                                                              |
| Un texte change en cours d'année, parfois avec effet rétroactif (le SMIG d'avril 2026 valait au 1er janvier) | Valeurs datées ; le rappel est une ligne d'une fiche suivante ; les fiches émises ne bougent pas                                                                                                                                                                                |
| Une migration casse une école existante                                                                      | Ajouts facultatifs seulement, passage au calcul choisi par l'école, tests e2e existants gardés, préprod d'abord                                                                                                                                                                 |
| Numéros d'identité, numéros CNSS et RIB exposés                                                              | Table à part, hors traces et journaux, isolation testée, droits de V6. Les politiques PostgreSQL (RLS) ne sont pas encore actives en production (`docs/architecture.md`) : leur activation, chantier à part, est à programmer avant que de vraies écoles saisissent ces numéros |
| Le programme dépasse le lancement                                                                            | V0 à V3 donnent une fiche légale ; V4 à V6 peuvent suivre. Si le lancement précède V3, la phrase de la page publique est ajustée                                                                                                                                                |
| Un fichier refusé par la CNSS ou l'administration                                                            | États lisibles d'abord ; fichier après lecture du tracé et dépôt d'essai                                                                                                                                                                                                        |
| Un compte sans accès sert à se connecter                                                                     | Marque lue par la connexion et la réinitialisation, tests, aucun e-mail envoyé                                                                                                                                                                                                  |
| Site et téléphone divergent                                                                                  | L'API seule calcule ; un code inconnu s'affiche tel quel, ce qui est déjà le cas ; l'application n'est pas encore dans les stores                                                                                                                                               |

## 11. Critères d'acceptation

- [ ] Le moteur reçoit toutes ses valeurs légales en argument ; chacune a sa source, son jour d'effet et
      son état. Les deux exemples du relevé sont reproduits, à la précision où ils sont publiés.
- [ ] Une fiche calculée porte les mentions de l'article 143 et s'imprime à l'identique après un changement
      de nom, d'école ou de contrat ; annulée, elle reste lisible par la direction et par le salarié.
- [ ] Une école qui ne complète rien garde ses contrats, ses congés et ses fiches saisies, sans changement.
- [ ] Toutes les migrations sont des ajouts ; chaque nouvelle table est dans `TENANT_SCOPED_MODELS`, a son
      test d'isolation et sa politique.
- [ ] Chaque défaut du §2.2 corrigé dans le code a un test qui échouait avant sa correction.
- [ ] Le solde de congés suit l'acquisition légale en jours ouvrables ; un congé non payé paraît sur la fiche.
- [ ] L'école sort d'un mois son journal de paie, son état fiscal et sa liste de virement, et d'un
      trimestre son état CNSS.
- [ ] Aucun salaire dans les journaux techniques ni dans la console ; la lecture d'un salaire par un autre
      que l'intéressé laisse une trace.
- [ ] Le comptable a validé la table avant la première fiche calculée d'une école réelle.
- [ ] Quatre langues, aucun texte en dur, un code et une phrase par refus ; couverture d'au moins 70 %.

## 12. Choix faits par l'auteur, à confirmer à la lecture

1. Quatre corrections de code passent en V0, avant la vague où la liste de départ les plaçait : les
   montants masqués dans le journal de la plateforme (V6), le terme d'un CDD (V2), l'avis d'une fiche
   émise ou annulée (V3), le refus de deux congés le même jour (V4). Aucune ne demande de migration.
2. Les versions annulées vont dans une table à part, plutôt que de remplacer l'index unique de `Payslip`.
3. La marque « sans accès » est une colonne du compte (`User`), lue par la connexion : à accorder à part.
4. Le comptable a besoin d'un rôle qui n'ouvre rien seul : une valeur de plus dans `UserRole` (migration E).
5. Un directeur peut émettre sa propre fiche, et le congé d'un directeur unique est enregistré comme
   accordé, chacun avec sa trace : la plupart des écoles n'ont pas de second lecteur avant V6.
6. Le prorata d'un mois : jours calendaires couverts sur jours du mois, à valider par le comptable.
7. Sur téléphone : lecture et actes du quotidien ; fiche légale, paie du mois et états se font sur le site.
8. Un simulateur de fiche en V1, pour que le comptable vérifie le moteur avant toute vraie fiche : il n'est
   ni dans les décisions de départ ni dans le plan de V0 et V1.
9. Deux ajouts à la fiche légale : l'identité telle que sur la carte d'assuré, que le fichier de la CNSS
   demande, et la date de réception des pièces des déductions d'enfants (sans pièce, pas de déduction).
10. Ce programme ne clôt pas les mois : une fiche s'annule avec un motif, et chaque état nomme ses versions.
11. L'école choisit le mois de son passage aux fiches calculées ; le code refuse de calculer pour une école
    réelle tant que son identité d'employeur est incomplète ou que la table n'est pas validée (§8, V3).
