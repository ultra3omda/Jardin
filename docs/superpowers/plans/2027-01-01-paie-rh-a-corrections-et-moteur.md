# Paie et RH conformes — Plan A : corrections sans migration (V0) et moteur légal (V1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Statut :** V0 et V1, sans migration, lancées le 2027-01-01 sur reprise demandée par le propriétaire. À partir de V2 (première migration), rien ne se code avant son accord (CLAUDE.md, « Workflow par vague »).

**Goal:** livrer les deux premières vagues du programme « paie et RH conformes », une PR chacune vers `fatma`. V0 corrige, sans toucher à la base, les défauts vérifiés du dossier du personnel qui ne demandent ni migration ni choix juridique. V1 livre dans `packages/shared` le moteur de paie et ses valeurs légales datées, vérifiés sur les deux exemples publiés du relevé, sans les brancher.

**Architecture:** V0 reste dans le module existant (`apps/api/src/hr`, ses écrans du site et du téléphone). Les règles nouvelles s'écrivent dans des fichiers à part (`leave-rules.ts`, `contract-rules.ts`), les bornes communes aux trois applications dans `packages/shared`, et chaque refus porte un code. V1 ajoute `packages/shared/src/payroll` : des fichiers de valeurs légales datés, un par date d'effet (`legal/`), et une fonction pure, `computePayslip`, qui reçoit ces valeurs en argument et ne manie que des millimes entiers. L'API ne s'en servira qu'en V3 ; le site et le téléphone ne calculent jamais, ils affichent.

**Tech Stack:** NestJS 10 et class-validator, Prisma 5 (schéma inchangé), Next.js 14 (route handlers, next-intl), Expo SDK 54 (i18next), TypeScript strict ; Vitest (api, web, shared), Jest (mobile). Aucune dépendance nouvelle.

**Spec:** `docs/superpowers/specs/2027-01-01-paie-rh-conformes-design.md` — §8 (V0 et V1), §6 (le moteur), §4.1 (principes), §3 (ce que demande le droit), §12 (choix à confirmer). La spec renvoie, pour les valeurs légales et leurs sources, à `docs/payroll/droit-applicable-tunisie.md`, écrit en même temps que ce plan à partir du même relevé du droit.

**Écart avec la spec, à accorder avant de coder :** le simulateur de fiche est en V1 dans la spec (§8 et §12, choix 8) ; il est absent ici, où rien n'appelle encore le moteur. S'il est confirmé, c'est une tâche de plus après la tâche 13. Les quatre corrections que la spec avance en V0 (§12, choix 1) sont aux tâches 2 à 5.

## État de départ (2027-01-01)

- Le dossier du personnel tient des contrats, des congés et des fiches de paie. Une fiche part du salaire de base du « contrat du mois » et de lignes saisies à la main. Rien de légal n'est calculé, et la fiche le dit.
- L'audit du code a vérifié 88 constats (59 relevés, 29 ajoutés à la vérification), souvent le même vu de l'API, du site et du téléphone (spec, §2.2). Ce plan prend ceux qui se corrigent dans le code seul ; les autres sont listés à la fin de V0, avec leur vague.
- `leaves.service.ts` fait 299 lignes, `contracts.service.ts` 261, `payroll.service.ts` 256 : toute règle nouvelle s'écrit dans un fichier à part.
- Des essais fixent aujourd'hui ce que V0 change. Ils sont à réécrire, pas à supprimer : deux contrats sans fin pour dater une augmentation et des fiches de 2035 (`apps/api/test/payslips.e2e-spec.ts`), un contrat clos parce que l'employé a fermé son compte et un congé de 2035 (`apps/api/test/employee-departure.e2e-spec.ts`), un CDD sans fin et deux contrats commencés le même jour pour un enseignant (`apps/api/test/hr.e2e-spec.ts`), une seconde demande de congé sur un jour déjà accepté (`apps/api/test/leave-requests.e2e-spec.ts`). Plusieurs demandent des congés à des jours de 2026 écrits en dur.
- `packages/shared` n'a rien sur la paie, hormis `ANNUAL_LEAVE_ALLOWANCE_DAYS`.
- Le relevé du droit tunisien 2026-2027 donne pour chaque règle une valeur, un texte et le verdict d'une vérification indépendante ; une seconde vérification a repris 41 points restés sans avis, et c'est elle qui prévaut. Aucun texte officiel n'a pu être ouvert : tout vient d'extraits de recherche, et « confirmé » veut dire recoupé par une autre recherche, non lu dans le texte. Les points encore « non vérifié » le sont souvent parce que le budget de recherche s'est épuisé, pas parce qu'un doute a été trouvé.

## Global Constraints

- Dépôt **public** : aucun secret, aucun détail du serveur, aucun salaire réel dans un essai, un guide ou une PR.
- Schéma Prisma intact dans les deux vagues : aucune migration, aucune valeur d'énumération ajoutée.
- Aucune modification de `.github/workflows/` ni du `package.json` racine.
- Le code de facturation et de paiement et le code d'isolation entre écoles ne sont pas touchés. Toute requête nouvelle porte le `tenantId` de l'école.
- Une PR par vague, vers `fatma` ; fusion quand la CI est verte ; mise en production sur accord explicite du propriétaire seulement.
- TypeScript strict, fichiers de moins de 300 lignes, fonctions de moins de 50, aucun nombre ni texte en dur. Chaque tâche finit par un commit (Conventional Commits).
- Les essais s'écrivent d'abord, et échouent avant le code. Pour le moteur, c'est sans exception. Un essai fixe son « aujourd'hui » ou compte ses jours à partir de lui : son résultat ne dépend pas du jour où il tourne.
- Après un changement dans `packages/shared`, le compiler (`pnpm --filter @ecole-saas/shared build`) avant un essai de l'API ou du site lancé par `exec vitest` : seul `pnpm test` le fait de lui-même.
- Un refus de l'API porte un `code` ; sa phrase s'écrit dans les quatre fichiers de `packages/shared/src/refusals/`. Toute phrase d'écran existe en fr, en, es et ar, sur le site et sur le téléphone, dans le ton de `docs/languages.md`.
- Un montant ne paraît ni dans un journal technique, ni dans un avis, ni dans la console de la plateforme.
- Aucune valeur légale n'est écrite si elle ne figure pas au relevé du droit. Une valeur corrigée par la vérification remplace l'originale.
- Un écran modifié suit le système V8 (compétence `frontend-design`, `design-system/klasso/MASTER.md`) ; la fiche `design-system/klasso/pages/ressources-humaines.md` est mise à jour avec lui.

## Review Focus

1. **Lignes qui enfreignent déjà les règles nouvelles** (contrats ou congés qui se chevauchent, CDD sans fin, brouillon d'un mois à venir) : elles restent lisibles et corrigibles. Le contrôle porte sur une création, un changement de dates ou de type, une acceptation et une émission ; rien n'est réécrit en base. → tâches 1 à 3.
2. **Ordre des verrous** : la personne, puis le contrat, partout (`create`, `change`, `closeStaffFile`). Deux écritures au même instant ne se bloquent pas l'une l'autre et ne passent pas toutes les deux. → tâches 2 et 3.
3. **Avis** : ni montant ni motif sur un téléphone verrouillé ; rien pour un compte fermé ; rien ne sort d'une école de démonstration. → tâche 4.
4. **Compte fermé par l'employé** : son contrat court toujours. La direction le sait aussitôt, et la paie du mois reste possible. → tâche 4.
5. **Journal** : les montants sont retirés à la lecture, pour la plateforme seulement. L'école garde les siens, et les traces anciennes sont couvertes. → tâche 5.
6. **Essais réécrits** : chaque attente changée l'est exprès et figure dans la PR ; aucun essai ne dépend d'un mois ou d'un jour écrit en dur, à venir ou passé : la borne des congés refusera, dès la mi-janvier 2027, les jours de 2026 qu'ils demandent aujourd'hui. → tâches 1 à 4.
7. **Le moteur ne sert encore à rien** : aucun fichier de `apps/` n'appelle `computePayslip` ni `legalValuesAt` avant V3. → tâche 13.
8. **Pas un nombre à virgule dans le moteur** : chaque montant est un entier sûr ; les deux exemples publiés sont reproduits à leur précision, le millime pour le premier, deux décimales pour le second. → tâches 10 et 13.
9. **Aucune valeur légale hors de `legal/`**, chacune avec son texte, sa source et son état ; une valeur changée sans nouvelle version des règles fait échouer un essai. → tâche 11.

---

## Vague V0 — corrections sans migration

Refus ajoutés : déclarés dans `apps/api/src/hr/hr-refusals.ts`, phrase dans les quatre langues (contrôlé par `every-refusal.spec.ts`). En arabe, la date donnée en exemple s'écrit entre `\u2068` et `\u2069` (`packages/shared/src/refusals.spec.ts`).

| Code | Réponse | Phrase en français |
|---|---|---|
| `DAY_NOT_READABLE` | 400 | « Cette date n'est pas lisible. Écrivez-la ainsi : 2026-10-15. » |
| `PAYSLIP_MONTH_TO_COME` | 400 | « Ce mois n'a pas encore commencé. Une fiche de paie se prépare pour le mois en cours ou pour un mois passé. » |
| `LEAVE_DAYS_TOO_FAR` | 400 | « Ces dates sont trop loin d'aujourd'hui, ou le congé est trop long. Vérifiez l'année. » |
| `LEAVE_OVERLAP` | 409 | « Cette personne a déjà un congé, demandé ou accepté, sur une partie de ces jours. Choisissez d'autres jours. » |
| `CONTRACT_OVERLAP` | 409 | « Cette personne a déjà un contrat sur ces dates. Donnez d'abord une date de fin à l'autre contrat. » |
| `FIXED_TERM_NEEDS_END` | 400 | « Un contrat à durée déterminée a une date de fin. Indiquez-la. » |

### Task 1: Fiches — une date illisible répond 400, un mois à venir est refusé, un mois incomplet est signalé

**Files:**
- Create: `packages/shared/src/staff-file-limits.ts`
- Test: `packages/shared/src/staff-file-limits.spec.ts` et `apps/api/src/hr/school-days.spec.ts` (nouveaux), `apps/api/test/payslips.e2e-spec.ts`, `apps/api/test/employment-contracts.e2e-spec.ts`, `apps/api/test/leave-requests.e2e-spec.ts`, `apps/web/app/[locale]/(app)/hr/__tests__/payslips.test.tsx`, `apps/mobile/__tests__/payslips.test.tsx`
- Modify: `packages/shared/src/index.ts`, `apps/api/src/hr/school-days.ts`, `hr-refusals.ts`, `contract-in-force.ts`, `payroll.service.ts`, `payslip-reader.service.ts`, `payslip.mapper.ts`, `dto/payslip.dto.ts`, `packages/shared/src/refusals/{fr,en,es,ar}.json`, `apps/web/lib/validation/hr.schemas.ts`, `apps/web/components/crud/payslip-generate-form.tsx`, `apps/web/components/hr/payslip-sheet.tsx`, `apps/mobile/components/hr/new-payslip.tsx`, `apps/mobile/components/hr/payslip-details.tsx`, les `hr.json` des deux applications

**Interfaces:**
- Produces: `isMonthToCome(period: string, today: string): boolean` ; sur un brouillon, `PayslipResponseDto.partialMonth: { firstDay: string; lastDay: string } | null` ; refus `DAY_NOT_READABLE` et `PAYSLIP_MONTH_TO_COME`.

- [ ] **Step 1: Essais qui échouent.**
  - `schoolDayOf('2026-09-01T10', 'Africa/Tunis')` et `'2026-09-01T'` lèvent `DAY_NOT_READABLE` ; `'2026-09-01'` et `'2026-08-31T23:00:00.000Z'` donnent le 1er septembre (un téléphone envoie son minuit).
  - Un contrat, puis un congé, envoyés avec `startDate: '2026-09-01T10'` : 400 et le code, plus de 500.
  - `isMonthToCome` : faux pour le mois en cours, vrai pour le suivant, juste au passage de décembre à janvier.
  - Une fiche demandée pour le mois suivant : 400 `PAYSLIP_MONTH_TO_COME` ; pour le mois en cours : 201 ; un brouillon d'un mois à venir écrit avant la règle ne s'émet pas.
  - Le brouillon d'un contrat commencé le 24 du mois porte `partialMonth` du 24 au dernier jour ; celui d'un mois couvert en entier porte `null`. Les deux écrans le disent au-dessus des lignes : la fiche part du salaire entier.
- [ ] **Step 2: Lancer** `pnpm --filter @ecole-saas/shared test`, puis `pnpm --filter @ecole-saas/shared build && pnpm --filter @ecole-saas/api exec vitest run src/hr/school-days.spec.ts test/payslips.e2e-spec.ts` (l'API lit le paquet partagé une fois compilé). Expected: FAIL.
- [ ] **Step 3: Implémenter.** `schoolDayOf` refuse ce que `Date` ne sait pas lire. `generate()` et `issue()` comparent la période au mois en cours de l'école (`todayAt`). Un brouillon relit le contrat du mois pour dire les jours qu'il couvre.
- [ ] **Step 4: Réécrire les essais qui génèrent des fiches de 2035** : les mois se calculent à partir du mois en cours de l'école ; « rien n'est payé après la fin d'un contrat » se prouve sur des mois passés, ou sur `contractForMonth` seul.
- [ ] **Step 5: Écrans.** Le champ du mois reçoit `max` sur le site et le schéma refuse au-delà ; le téléphone le dit sous le champ (`hr.problems.monthToCome`).
- [ ] **Step 6: Relancer.** Expected: PASS ; ESLint propre.

### Task 2: Congés — des jours plausibles, pas deux congés le même jour, un solde juste

**Files:**
- Create: `apps/api/src/hr/leave-days.ts` (le décompte des jours, sorti de `leaves.service.ts`), `apps/api/src/hr/leave-rules.ts`
- Test: `apps/api/src/hr/leave-days.spec.ts` (les essais du décompte y passent depuis `leaves.service.spec.ts`), `packages/shared/src/staff-file-limits.spec.ts`, `apps/api/test/{leave-requests,hr-leaves,own-data-export,employee-departure}.e2e-spec.ts`, `apps/web/app/[locale]/(app)/hr/__tests__/leaves.test.tsx`, `apps/web/app/[locale]/(app)/mon-dossier/__tests__/own-file.test.tsx`, `apps/mobile/__tests__/staff-file.test.tsx`
- Modify: `apps/api/src/hr/leaves.service.ts`, `own-employment.ts`, `employee.ts`, `hr-refusals.ts`, `packages/shared/src/staff-file-limits.ts`, les refus des quatre langues, `apps/web/lib/validation/hr.schemas.ts`, `apps/web/components/crud/leave-request-form.tsx`, `apps/mobile/components/hr/use-leave-form.ts`, `apps/mobile/components/hr/form-checks.ts`

**Interfaces:**
- Produces: `LEAVE_EARLIEST_DAYS_BACK = 366`, `LEAVE_LATEST_DAYS_AHEAD = 731`, `LEAVE_LONGEST_DAYS = 366`, `isLeaveTooFar(firstDay, lastDay, today): boolean` ; `leaveTurn(tenantId, userId): string` ; refus `LEAVE_DAYS_TOO_FAR` et `LEAVE_OVERLAP`. Ces trois bornes gardent d'une faute de frappe : ce ne sont pas des règles de droit, et une longue maladie de plus d'un an se saisit en plusieurs demandes.

- [ ] **Step 1: Essais qui échouent.**
  - Solde : un congé payé du 1er au 10 juillet et un autre du 1er au 15, tous deux acceptés, font 15 jours pris, pas 25.
  - Bornes, comptées depuis le jour de l'essai : une fin dont l'année est tapée de travers, trente-cinq ans trop loin, est refusée ; un congé de maladie du mois dernier est accepté ; 367 jours sont refusés.
  - Une demande sur des jours déjà demandés ou acceptés pour la même personne : 409 `LEAVE_OVERLAP`. Un congé refusé, retiré ou annulé ne compte pas ; celui d'un collègue non plus.
  - Deux demandes identiques envoyées au même instant : une seule passe. Deux demandes en attente qui se chevauchaient avant la règle : la seconde acceptation répond 409.
  - La liste de la direction commence par les demandes en attente.
  - Un congé se lit au jour de l'école, comme un contrat : dans la réponse, l'avis et la trace.
  - Un directeur lit le solde d'un autre directeur de son école (200) ; l'identifiant d'un parent répond toujours 404.
- [ ] **Step 2: Lancer.** Expected: FAIL.
- [ ] **Step 3: Implémenter.** `create()` contrôle les bornes puis, dans la transaction et sous `leaveTurn`, le chevauchement. `review()` prend le même tour avant d'accepter. `computeBalance` compte chaque jour une fois. `balance()` accepte quiconque peut avoir un congé : enseignant, personnel, direction de l'école. `list()` trie par état, puis par premier jour ; `toResponse` passe par `schoolDay()`.
- [ ] **Step 4: Écrans et jours des essais.** Les deux formulaires lisent `isLeaveTooFar` et le disent sous les dates (`hr.problems.daysTooFar`). Tout essai qui demande un congé compte ses jours à partir d'aujourd'hui, ou fixe son horloge comme le font déjà ceux du téléphone (`itIs` ; pour l'API, la même aide dans `apps/api/test/support/clock.ts`, à créer) : ceux qui écrivent 2035, mais aussi ceux qui écrivent un jour de 2026 ou de janvier 2027, que la borne du passé refuserait l'un après l'autre dès la mi-janvier 2027.
- [ ] **Step 5: Relancer.** Expected: PASS ; `leaves.service.ts` reste sous 300 lignes.

### Task 3: Contrats — pas deux contrats le même jour, un CDD a sa fin

Un contrat à durée déterminée doit indiquer sa durée, faute de quoi il est réputé à durée indéterminée (Code du travail, art. 6-4 nouveau, loi n° 2025-9 : confirmé au relevé, sur des extraits). Le cas légal du CDD demande un champ : il attend V2.

**Files:**
- Create: `apps/api/src/hr/contract-rules.ts`
- Test: `apps/api/src/hr/contract-rules.spec.ts`, `apps/api/src/hr/payroll.service.spec.ts`, `apps/api/test/employment-contracts.e2e-spec.ts`, `apps/api/test/payslips.e2e-spec.ts`, `apps/api/test/hr.e2e-spec.ts`
- Modify: `apps/api/src/hr/contracts.service.ts`, `departure.ts`, `contract-in-force.ts`, `dto/employment-contract.dto.ts`, `hr-refusals.ts`, les refus des quatre langues, `apps/web/lib/validation/hr.schemas.ts`, `apps/web/components/crud/employment-contract-form.tsx`, `apps/mobile/components/hr/use-contract-form.ts`

**Interfaces:**
- Produces: `employeeTurn(tenantId, userId): string` ; `overlaps(contracts, start, end): boolean` ; refus `CONTRACT_OVERLAP` et `FIXED_TERM_NEEDS_END`. `UpdateEmploymentContractDto` perd `status` : seuls `end()` et un changement de fin le modifient.

- [ ] **Step 1: Essais qui échouent.**
  - `overlaps` : vrai pour un contrat dans un autre, pour deux contrats du même jour, pour un contrat sans fin devant un début plus tardif ; faux pour un successeur qui commence le lendemain de la fin ; un contrat supprimé ne compte pas, un contrat clos compte jusqu'au jour où il s'est arrêté, celui que lit la paie (`lastDayOf`).
  - `contractForMonth` : entre deux contrats du même premier jour, toujours le même (le dernier créé), quel que soit l'ordre des lignes.
  - Un second contrat sur des jours déjà couverts : 409 `CONTRACT_OVERLAP` ; 201 une fois la fin du premier posée la veille ; une date déplacée sur un autre contrat : 409 ; les heures d'un contrat qui chevauchait déjà se corrigent (200).
  - Un CDD sans fin : 400 `FIXED_TERM_NEEDS_END`, à la création et quand un contrat devient CDD ou perd sa fin.
  - `PATCH { status: 'ENDED' }` : 400.
  - Deux créations identiques au même instant : une seule passe. Un contrat créé pour un compte fermé entre-temps est refusé.
- [ ] **Step 2: Lancer.** Expected: FAIL.
- [ ] **Step 3: Implémenter.** `create()` se fait dans la transaction : tour de la personne, compte relu, chevauchement, écriture. `change()` lit le contrat, prend le tour de la personne puis celui du contrat, et ne contrôle le chevauchement que si une date ou l'état change. `closeStaffFile` prend le tour de la personne avant de lister. `contractForMonth` départage par premier jour, date de création, identifiant.
- [ ] **Step 4: Réécrire** l'augmentation par un second contrat (le premier finit le 2026-12-31) et, dans `hr.e2e-spec.ts`, le CDD sans fin (il en reçoit une) et le second contrat donné, le même jour, à un enseignant qui en a déjà un (il va à quelqu'un qui n'en a pas).
- [ ] **Step 5: Écrans.** Pour un CDD, la fin est obligatoire sur le site (schéma, libellé sans « facultatif ») et sur le téléphone (`hr.problems.fixedTermEnd`).
- [ ] **Step 6: Relancer.** Expected: PASS ; `contracts.service.ts` reste sous 300 lignes.

### Task 4: Avis — fiche émise ou annulée, demande retirée, compte supprimé par l'employé

**Files:**
- Test: `apps/api/src/notifications/delivery/notice-text.spec.ts`, `apps/api/src/notifications/notification-destinations.spec.ts`, `apps/api/test/payslip-access.e2e-spec.ts`, `apps/api/test/leave-requests.e2e-spec.ts`, `apps/api/test/employee-departure.e2e-spec.ts`, `apps/web/lib/nav/__tests__/notification-pages.test.ts`, `apps/mobile/lib/notifications/__tests__/routes.test.ts`, `apps/web/app/[locale]/(app)/profile/own-profile.test.tsx`, `apps/mobile/__tests__/own-account.test.tsx`
- Modify: `apps/api/src/notifications/delivery/notice.ts`, `notice-record.ts`, `texts/{fr,en,es,ar}.ts`, `apps/api/src/notifications/notification-destinations.ts`, `apps/api/src/hr/hr-notices.service.ts`, `payroll.service.ts`, `leaves.service.ts`, `apps/api/src/users/own-account.service.ts`, `users.module.ts`, `apps/mobile/lib/notifications/routes.ts`, `apps/web/app/[locale]/(app)/profile/delete-account-dialog.tsx`, `apps/mobile/components/profile/close-account-sheet.tsx`, les `profile.json` des deux applications

**Interfaces:**
- Produces: sujets d'avis `payslip` (`period`, `payslipId`, `event: 'issued' | 'cancelled'`) et `staff-account-closed` (`employee`, `employeeId`, `hasRunningContract`) ; événement de congé `withdrawn` (`employee`). Les deux sujets s'enregistrent sous le type `SYSTEM`, reconnus par `payslipId` et par `kind`.

- [ ] **Step 1: Essais qui échouent.**
  - Une fiche émise, puis annulée : l'employé reçoit un avis à chaque fois, qui nomme le mois, ne porte ni montant ni motif, et mène à `/mon-dossier?tab=payslips` et à `/(app)/manage/my-file?tab=payslips`. Un compte fermé ne reçoit rien ; un brouillon créé ou supprimé n'annonce rien.
  - Un employé retire sa demande de congé : la direction, qui avait reçu la demande, reçoit le retrait.
  - Une enseignante supprime son compte : son contrat reste en cours, sa demande de congé reste en attente, aucune trace `contract.ended` n'est écrite, et la fiche du mois se prépare toujours. Chaque compte de la direction reçoit « … a supprimé son compte Klasso », qui dit que le contrat court toujours, vers `/hr?tab=contracts` et `/(app)/manage/hr?tab=contracts`.
  - Un compte fermé par l'école clôt toujours les contrats, comme aujourd'hui.
  - Chaque page citée existe et s'ouvre à son lecteur (essais du site et du téléphone).
- [ ] **Step 2: Lancer.** Expected: FAIL.
- [ ] **Step 3: Implémenter.** `OwnAccountService.close()` ne passe plus par `closeStaffFile`. Les avis partent après la transaction, par `HrNotices` pour la paie et les congés, par `NoticeDeliveryService` depuis `OwnAccountService` (`UsersModule` importe `NotificationsModule`). Texte d'une annulation : « La direction a annulé votre fiche de paie de novembre 2026 : ne l'utilisez plus. »
- [ ] **Step 4: Dire à l'employé ce qu'il fait.** Avant de supprimer son compte, un enseignant ou un membre du personnel lit que son contrat et ses congés restent au dossier de l'établissement, et que la direction est avertie (`profile.closing`, quatre langues, site et téléphone).
- [ ] **Step 5: Relancer.** Expected: PASS ; `payroll.service.ts` reste sous 300 lignes.

### Task 5: Journal — la plateforme ne lit plus les salaires, un changement de nom garde ses deux valeurs

**Files:**
- Test: `apps/api/src/admin/activity/trace-details.spec.ts` (nouveau), `apps/api/test/platform-audit.e2e-spec.ts`, `apps/api/test/school-activity.e2e-spec.ts`, `apps/api/src/users/users.service.spec.ts`
- Modify: `apps/api/src/admin/activity/trace-details.ts`, `apps/api/src/admin/audit.service.ts`, `apps/api/src/users/users.service.ts`, `docs/GUIDE_UTILISATION.md`

**Interfaces:**
- Produces: `detailsForPlatform({ resource, metadata }): TraceDetails`. Pour `contract` et `payslip`, il retire `baseSalary`, `grossSalary`, `totalDeductions`, `netSalary`, `netBefore`, `netAfter`, `component`, `components`, `reason` et la valeur de `values.baseSalary` ; le nom du champ reste dans `fields`.

- [ ] **Step 1: Essais qui échouent.** Une école enregistre un contrat, change son salaire, émet puis annule une fiche : le journal de la plateforme liste ces actes avec l'école, la personne et le mois, sans aucun montant, libellé de ligne ni motif ; le journal de l'école les montre comme avant. Une trace écrite avant ce changement est couverte aussi. Un enseignant qui change son nom laisse une trace avec l'ancien et le nouveau ; celui qui n'enregistre que sa langue ne fait pas dire que son nom a changé.
- [ ] **Step 2: Lancer.** Expected: FAIL.
- [ ] **Step 3: Implémenter.** `toEntry` passe par `detailsForPlatform`. `UsersService.updateProfile` trace par `describeChanges(existing, updated, { show: ['firstName', 'lastName', 'locale'] })` ; le site lit déjà les deux formes de trace.
- [ ] **Step 4: Guide.** `docs/GUIDE_UTILISATION.md` dit ce que ce journal montre : les actes de la plateforme et des écoles, sans les montants de la paie.
- [ ] **Step 5: Relancer.** Expected: PASS.

### Task 6: Site — le PDF ne se garde pas, les notes d'un contrat, des phrases vraies

**Files:**
- Test: `apps/web/lib/api/proxy-files.test.ts`, `apps/web/app/[locale]/(app)/hr/__tests__/{contracts,leaves,payslips,staff}.test.tsx`, `apps/web/lib/nav/__tests__/closed-page.test.ts`, `apps/web/app/[locale]/(app)/teachers/__tests__/teachers.test.tsx`, `apps/api/test/school-accounts.e2e-spec.ts`
- Modify: `apps/web/app/api/hr/[[...action]]/route.ts`, `apps/web/lib/api/hr.ts`, `apps/web/lib/validation/hr.schemas.ts`, `apps/web/components/crud/employment-contract-form.tsx`, `apps/web/components/crud/leave-request-form.tsx`, `apps/web/components/hr/contracts-section.tsx`, `contract-dialogs.tsx`, `payslip-questions.tsx`, `leave-questions.tsx`, `request-leave.tsx`, `apps/web/components/accounts/correct-account-dialog.tsx`, `apps/web/lib/nav/closed-page.ts`, `apps/web/app/[locale]/(app)/teachers/teacher-dialogs.tsx`, `apps/web/messages/{fr,en,es,ar}/{hr,accounts}.json`, `apps/api/src/users/dto/staff.dto.ts`

- [ ] **Step 1: Essais qui échouent.**
  - `Cache-Control: private, no-store` de l'API arrive au navigateur par `/api/hr` ; une réponse qui n'en porte pas reçoit la même valeur.
  - Une note écrite sur le téléphone se lit sous le contrat et se corrige ; corriger les heures seules n'envoie pas `notes` ; la vider envoie `null`.
  - Quand un contrat est refusé parce qu'il en chevauche un autre, la fenêtre propose de donner à l'autre une fin la veille, puis enregistre.
  - La fenêtre de correction dit, sous le salaire, que les fiches non émises prendront le nouveau montant, mois passés compris, et comment dater une augmentation.
  - La demande de congé de la direction s'ouvre sans personne dans « Pour », et ne part pas sans ce choix.
  - Émettre ou annuler la fiche de quelqu'un dont le compte est fermé ne dit plus qu'il la lira, mais de la lui remettre. Annuler un congé ne dit « reçoit une notification » que si quelqu'un en reçoit une. Accepter un congé dit quand le solde n'a pas pu être lu.
  - Fermer le compte d'un enseignant dit ce qui s'arrête (`useWhatStops`), qu'un contrat à venir est supprimé et que la réactivation ne rend pas les contrats.
  - Le téléphone d'un enseignant ou d'un membre du personnel se corrige et s'efface (`UpdateTeacherDto`, `UpdateStaffDto`).
  - Un parent qui tape `/hr` ou `/mon-dossier` est renvoyé comme devant toute page faite pour d'autres.
- [ ] **Step 2: Lancer** `pnpm --filter @ecole-saas/web exec vitest run proxy-files closed-page hr/__tests__ teachers/__tests__`. Expected: FAIL.
- [ ] **Step 3: Implémenter**, puis relancer. Expected: PASS ; `pnpm --filter @ecole-saas/web test` sans régression. Les routes `billing`, `bulletins`, `activities` et `imports` ont le même défaut d'en-tête et ne sont pas touchées ici (voir « Reporté »).

### Task 7: Téléphone — émettre attend, un seul « Annuler », les chiffres de tout clavier

**Files:**
- Test: `apps/mobile/__tests__/payslips.test.tsx`, `apps/mobile/__tests__/{leave,contracts,payslips}-languages.test.tsx`, `apps/mobile/components/hr/__tests__/form-checks.test.ts` (nouveau)
- Modify: `apps/mobile/components/hr/payslip-window.tsx`, `reason-sheet.tsx`, `form-checks.ts`, `new-payslip.tsx`, `leave-sheet.tsx`, `contract-sheet.tsx`, `employee-picker.tsx`, `use-leave-form.ts`, `use-contract-form.ts`, `payslip-questions.tsx`, `leave-questions.tsx`, `apps/mobile/components/ui/sheet-footer.tsx`, `apps/mobile/lib/i18n/locales/{fr,en,es,ar}/{hr,accounts}.json`

- [ ] **Step 1: Essais qui échouent.**
  - Pendant qu'une ligne s'ajoute ou se retire, « Émettre », « Supprimer » et « Retirer » sont inactifs.
  - La feuille « Annuler cette fiche de paie ? » offre « Retour » et « Annuler la fiche », ce dernier en rouge (`SheetFooter` reçoit `cancelLabel`).
  - `٢٠٢٧-٠١-٠٤` est lu comme `2027-01-04` dans les dates, et `٢٠٢٧-٠١` dans le mois d'une fiche (`plainDigits`).
  - La demande de congé de la direction s'ouvre sans personne dans « Pour », et ne part ni sans ce choix ni tant que la liste des employés n'a pas pu être lue.
  - Comme sur le site : la proposition de clore l'autre contrat la veille, et les phrases d'une fiche pour quelqu'un qui est parti, d'un congé annulé sans avis, d'un solde illisible, d'un salaire corrigé et de la fermeture d'un compte.
- [ ] **Step 2: Lancer** `pnpm --filter @klasso/mobile exec jest payslips form-checks languages`. Expected: FAIL.
- [ ] **Step 3: Implémenter**, puis relancer. Expected: PASS.

### Task 8: Démonstration, mots, guides et deux essais manquants

**Files:**
- Modify: `apps/api/prisma/demo/shared/staff.ts`, `apps/api/prisma/demo/primary/primary-services.ts`, `apps/api/prisma/demo/nursery/nursery-services.ts`, `apps/api/src/hr/hr-refusals.ts` (commentaire périmé), `apps/web/messages/{fr,ar}/hr.json`, `apps/mobile/lib/i18n/locales/{fr,ar}/hr.json`, `apps/web/messages/ar/landing.json`, `docs/roadmap.md`, `docs/migration/AUDIT_KLASSO_VS_EDUCAKIDS.md`, `docs/demo-scenarios.md`
- Test: `apps/api/test/demo-seed.e2e-spec.ts`, `apps/web/app/[locale]/(app)/hr/__tests__/*-in-arabic.test.tsx`, `apps/api/test/multi-tenant-isolation.e2e-spec.ts`, `apps/api/test/hr-payroll.e2e-spec.ts`

- [ ] **Step 1: Essai qui échoue** dans `demo-seed.e2e-spec.ts` : aucune ligne d'une fiche de démonstration ne s'appelle « CNSS » ni « Impôt sur le revenu », et aucun motif de congé ne parle d'une pièce jointe.
- [ ] **Step 2: Démonstration.** Retirer les deux lignes, calculées avec des taux inventés (`SOCIAL_SECURITY_RATE`, `INCOME_TAX_RATE`), et garder la prime de transport : le moteur les recalculera en V3. Le congé dit « Rendez-vous médical », sans « certificat joint » : un congé ne garde pas de pièce avant V4.
- [ ] **Step 3: Mots.** `whoLeft` sans accord de genre, et vrai aussi pour qui a fermé son propre compte (« compte désactivé », quatre langues) ; la page publique arabe nomme la fiche de paie comme le produit (`بطاقات الخلاص`, `docs/languages.md`).
- [ ] **Step 4: Guides.** La feuille de route ne dit plus « présence » du personnel et précise que la fiche se saisit à la main ; l'audit de parité ne dit plus « Klasso > » pour la paie ; le guide de démonstration ne promet plus la caisse au compte du personnel.
- [ ] **Step 5: Deux essais que l'audit dit manquants.** Un cas pour `PayslipComponent` dans `multi-tenant-isolation.e2e-spec.ts` (un essai de plus ; le code d'isolation n'est pas touché). Dans `hr-payroll.e2e-spec.ts`, le 404 de la fiche d'un collègue n'est vérifié que dans un `if` : il l'est toujours.
- [ ] **Step 6: Contrôle.** `pnpm lint`, `pnpm type-check`, `pnpm test` : verts.

### Task 9: Clôture de V0

- [ ] **Step 1: PR vers `fatma`**, qui liste les essais réécrits et les six refus ; CI verte ; fusion.
- [ ] **Step 2: Préprod.** `gh workflow run seed-demo.yml -f refresh=true`, puis dans l'école de démonstration : créer un second contrat pour une personne qui en a un ; fermer son compte en tant qu'enseignant et lire ce que reçoit la direction ; ouvrir le journal de la console ; demander une fiche du mois suivant, puis deux congés le même jour ; émettre une fiche et lire l'avis de l'employé ; vérifier `no-store` sur le PDF.
- [ ] **Step 3: Récapitulatif et arrêt**, avec la liste ci-dessous. V1 ne commence que sur accord.

### Reporté : ce qui demande une migration, une décision ou un avis

- **V2 (migration A)** — Le salaire daté : une augmentation saisie en corrigeant le contrat change encore les mois passés préparés ensuite (défaut grave, que les tâches 6 et 7 ne font que signaler). L'identité légale de l'employeur et de l'employé. L'employé sans accès et la direction salariée : d'ici là, un compte fermé dont le contrat court n'est proposé pour une fiche que trois mois (`NOTICE_MONTHS`), après quoi la direction rouvre le compte ou clôt le contrat. Le jour réel de fin d'un contrat et son motif. Le cas légal d'un CDD, la période d'essai, les heures d'un temps partiel. Les numéros de carte d'identité venus de l'import, à sortir de la référence technique des comptes (réécriture de données, à faire approuver).
- **V3 (migration B)** — La version annulée d'une fiche disparaît quand le mois est préparé de nouveau. Le nom imprimé sur une fiche émise suit le profil. Le mois incomplet, payé en entier. Le brouillon émis sans relire le contrat (ce contrôle pousserait aujourd'hui à régénérer avec le nouveau salaire : il attend le salaire daté). Les mentions de l'article 143, le paiement, la ligne envoyée deux fois après une réponse perdue, la page d'erreur d'un lien de document.
- **V4 (migration C)** — Le congé du directeur unique, que personne ne peut accepter. Une demande en attente qui se corrige. L'avis d'une demande saisie au nom de quelqu'un. Les jours ouvrables.
- **V5** — Les exports promis par les conditions générales. **V6** — La paie confiée à un compte choisi. **Hors programme** — Une même personne employée et parent de l'école avec une seule adresse (spec, §1).
- **Propriétaire** — Deux choix de la tâche 3 : une personne n'a plus deux contrats en même temps, pas même un temps partiel et des heures en plus ; et comment saisir un CDD de remplacement dont la fin n'est pas connue à la signature (une fin prévue, que l'on déplace ?). La page publique dit « fiches de paie » sans réserve : à nuancer si V3 n'est pas en production au lancement. L'en-tête `no-store` des PDF relayés par `billing`, `bulletins`, `activities` et `imports` : la route de facturation demande un accord.
- **Avocat** — La politique de confidentialité et la déclaration des stores ne citent pas les données d'emploi.

---

## Vague V1 — le moteur légal et ses valeurs datées

Le moteur suit les douze étapes de la spec (§6). Il reçoit tout : le mois, la date du paiement, les valeurs légales qui leur correspondent, l'employeur, le salarié, les segments du mois et ses éléments de paie. Il rend chaque ligne calculée avec sa base, son taux et son montant. Il ne lit ni la base de données ni l'horloge, et rend des codes de ligne, jamais un libellé : les langues sont l'affaire de V3. Il refuse toute période antérieure à janvier 2026, faute de SMIG établi avant. Restent hors de V1 : les heures supplémentaires, les absences (V4), le régime complémentaire de retraite, les prises en charge par l'État, les apprentis et les stagiaires, les non-résidents, la régularisation de fin d'année.

**Valeurs recoupées par l'une des deux vérifications** (`status: 'CONFIRMED'`), sur des extraits et non sur les textes :

| Valeur | En vigueur | Texte | Réserve |
|---|---|---|---|
| Barème de l'impôt : 0 % jusqu'à 5 000 DT, 15 % jusqu'à 10 000, 25 % jusqu'à 20 000, 30 % jusqu'à 30 000, 33 % jusqu'à 40 000, 36 % jusqu'à 50 000, 38 % jusqu'à 70 000, 40 % au-delà | depuis le 2025-01-01 | Code de l'IRPP et de l'IS, art. 44-I (loi de finances 2025, art. 36) | seuils de 30 000 à 70 000 non revus par la vérification (point 9) |
| Salaire imposable = brut imposable − cotisations sociales du salarié − frais professionnels ; la CSS ne s'en déduit pas | — | même code, art. 25 et 26 | confirmé par recalcul |
| Frais professionnels : 10 %, au plus 2 000 DT par an | — | art. 26 | — |
| Chef de famille : 300 DT par an ; enfant à charge : 100 DT, pour les quatre premiers | — | art. 40-I et 40-II | appui faible (un simulateur, un éditeur) |
| Enfant étudiant sans bourse, de moins de 25 ans : 1 000 DT à la place des 100, parmi les quatre premiers ; enfant infirme : 2 000 DT, quels que soient son âge et son rang. Tous deux comptent dans la retenue du mois | — | art. 40-II et 53 ; loi de finances 2013, art. 34 | seconde vérification ; pièces à demander : point 1 |
| Retenue du mois = impôt de l'année ÷ nombre de paies | — | art. 53-I | — |
| Prime ou treizième mois du même employeur : impôt de l'année avec, moins impôt de l'année sans | — | art. 53-I | seconde vérification ; nombre de paies : point 2 |
| CSS : 0,5 % des sommes payées du 2023-01-01 au 2026-12-31, 1 % à partir du 2027-01-01 ; selon la date de paiement ; sur tout le revenu net imposable ; rien jusqu'à 5 000 DT | voir la valeur | loi de finances 2018, art. 53 ; loi de finances 2026, art. 87 | le retour à 1 % tient à l'absence de prorogation, non à un article : aucune note de la DGI pour 2027 n'a été vue, la chercher en janvier 2027 ; le texte qui fonde le demi-point de 2023 à 2025 n'est pas tranché, sans effet depuis 2026 |
| CNSS : 9,18 % + 0,5 % (fonds perte d'emploi) pour le salarié, 16,57 % + 0,5 % pour l'employeur, sur toute la rémunération, sans plafond | fonds depuis le 2025-01-01 ; inchangé au 2027-01-01 | loi n° 60-30, art. 40 à 42 ; loi de finances 2025, art. 17 | pour 2027, aucun communiqué de la CNSS trouvé ; exclusions de la base : point 9 |
| SMIG par mois, 48 h / 40 h : 554,736 / 470,251 (2026), 582,400 / 493,304 (2027), 611,520 / 517,571 (2028) ; par heure : 2,667 / 2,713, 2,800 / 2,846, 2,940 / 2,986 ; 208 h et 173,33 h par mois | au 1er janvier de chaque année | décret n° 2026-67 ; Code du travail, art. 79 | le mois et l'heure se stockent tels que publiés ; il se juge sur la rémunération totale (point 10) |
| Travail occasionnel hors de l'activité principale, payé par un autre que l'employeur principal : retenue de 15 % du montant brut. C'est un acompte sur l'impôt de l'année. Elle vaut pour l'enseignant fonctionnaire payé par une école privée | — | Code de l'IRPP et de l'IS, art. 53, § II bis ; position DGELF n° 566 de 2010 | seconde vérification ; les autres enseignants payés à l'heure : point 6 |
| TFP : 2 % ; FOPROLOS : 1 % ; sur les salaires bruts, avantages en nature compris, avant cotisations. Une école privée les doit | — | loi n° 88-145, art. 29 et 30 ; loi n° 77-54 ; position DGELF n° 566 de 2010 | seconde vérification ; exceptions : point 4 |

**Points que le relevé ne tranche pas.** Une valeur du code qui en dépend porte `status: 'TO_CONFIRM'`. L'expert-comptable valide toute la table avant la première vraie fiche (spec, §4.1, principe 5) ; il tranche d'abord ceux-ci, avant que V3 branche le moteur :

1. Enfants : les pièces à demander pour l'enfant étudiant et pour l'enfant infirme (arrêté du ministre des finances du 29 mars 2013, non trouvé : sans pièce enregistrée, pas de déduction) ; le rang des enfants (selon un cours ancien, un cinquième enfant ne déduit rien, même quand l'un des quatre premiers cesse d'être à charge) ; la règle qui réserve la déduction des enfants au chef de famille, que personne n'a revue.
2. Treizième mois : le moteur compte douze paies par an. Est-ce juste quand le contrat prévoit un treizième mois ?
3. Entrée ou sortie en cours d'année : impôt annualisé sur douze mois. C'est la pratique décrite par les cabinets, non un texte lu (position DGELF n° 1844 de 2014, non lue). Pour un mois incomplet, ce qui s'annualise : le salaire du mois entier, ou la somme payée.
4. TFP et FOPROLOS : les exceptions, non recoupées. La personne physique imposée au forfait et l'association seraient hors de la TFP ; une exonération de TFP de trois ans est citée pour certaines petites entreprises nouvelles et pour les projets du secteur de l'enfance ; le cas d'un jardin d'enfants tenu par une personne physique n'est pas établi. Le moteur n'applique les deux taxes que si l'école se dit assujettie.
5. Accidents du travail : entre 0,4 % et 4 % selon l'activité. Aucune valeur par défaut : le taux notifié par la CNSS sera une donnée de l'école (V2).
6. Enseignants payés à l'heure. Celui dont l'école est l'activité unique ou principale est un salarié ordinaire, imposé au barème : cela se déduit du texte, sans exemple officiel. À trancher : la preuve de l'activité principale (une déclaration signée), un seuil d'exonération cité par des sources et à lire dans le texte, la CSS due ou non sur une paie à 15 %, la CNSS due ou non pour un agent public. Un propriétaire ou un gérant non salarié ne relève pas du régime des salariés (relevé, appui moyen) : `isCnssLiable` vaut aussi pour lui.
7. L'arrondi : aucun texte trouvé. Le moteur arrondit au millime le plus proche quand un montant devient une ligne, ce qui reproduit les deux exemples publiés ; la retenue CNSS tient en deux lignes arrondies chacune. À vérifier sur un bordereau de la CNSS de 2026 : le fonds de perte d'emploi y figure-t-il à part ou dans le taux, et est-il toujours appelé au premier trimestre 2027 ?
8. La date qui choisit chaque valeur : le jour du paiement pour la CSS (confirmé) ; le même jour pour le barème et les déductions, la période pour la CNSS et le SMIG (choix de ce plan). Le cas d'un salaire de décembre 2026 payé en janvier 2027. La CSS juste au-dessus du seuil de 5 000 DT (exemple 5), que les vérifications n'ont pas regardée.
9. Les seuils du barème au-dessus de 20 000 DT, à relire dans le texte. Les éléments de paie : l'article 38 exonère les allocations qui couvrent des frais justifiés de l'emploi, la gratification de fin de service dans les limites du droit du travail et les prestations de sécurité sociale (seconde vérification) ; le sort des autres indemnités, transport en espèces et présence compris, n'est pas recoupé, et « imposable » reste le choix par défaut. Les exclusions de la base CNSS (décret n° 2003-1098). Le moteur lit deux marques par élément ; leur liste vient avec le catalogue de V3.
10. Le prorata d'un mois incomplet en jours calendaires couverts sur jours du mois (spec, §12, choix 6). Le SMIG : selon l'énoncé corrigé du relevé, la rémunération totale se compare à celle d'un salarié payé au SMIG, soit le SMIG plus 36,112 DT de transport et 2,080 DT de présence par mois (592,928 DT à 48 h et 508,443 DT à 40 h en 2026). L'avertissement compare à ce total. À valider : ces deux montants en 2027 (aucun montant revalorisé n'a été vu, aucun texte trouvé pour la prime de présence) et leur prorata pour un temps partiel ou un salarié payé à l'heure. Le moteur ne reçoit pas encore les heures du contrat : il juge un temps plein, et V3 ne montre l'avertissement à un temps partiel qu'une fois ce prorata tranché.

**Exemples que les essais fixent :**

| # | Cas | Attendu | Origine |
|---|---|---|---|
| 1 | Brut 2 000,000, célibataire, sans enfant, payé en décembre 2026 | CNSS 193,600 ; imposable de l'année 19 676,800 (frais plafonnés à 2 000) ; impôt 264,100 ; CSS 8,199 ; net 1 534,101 | deux simulateurs en ligne (2026), recalculé par la vérification |
| 2 | Le même, payé le 2027-01-05 | CSS 16,397 ; net 1 525,903 | dérivé au relevé |
| 3 | Brut 1 575,000, célibataire, payé en janvier 2027 | CNSS 152,460 ; impôt 174,238 ; CSS 12,803 ; net 1 235,499 (publiés : 174,24, 12,80 et 1 235,50) | presse, lue dans un extrait ; le brut et le taux de 9,68 % sont déduits par recalcul |
| 4 | Revenu net imposable de 40 000 DT | CSS de l'année : 200 en 2026, 400 en 2027 | relevé |
| 5 | Imposable de l'année à 5 000,000, puis à 5 000,012 | rien ; puis, pour l'année, impôt 0,002 et CSS 50,000 à 1 % : la CSS porte sur tout le revenu | calcul de ce plan ; l'effet de seuil est à valider (point 8) |
| 6 | SMIG 48 h de 2027 pour tout brut, célibataire | imposable d'environ 5 681 ; environ 8,5 d'impôt et 4,7 de CSS par mois (moteur : 5 681,059, 8,513 et 4,734) ; aux cas 6 à 8, le brut est le SMIG seul : le moteur rend aussi `UNDER_MINIMUM_WAGE` (point 10) | ordres de grandeur du relevé ; aucune déduction propre au SMIG depuis 2014 (seconde vérification) |
| 7 | Le même, chef de famille, quatre enfants | imposable d'environ 4 981 : ni impôt ni CSS | relevé |
| 8 | SMIG 40 h de 2027, célibataire | imposable d'environ 4 812 : ni impôt ni CSS | relevé |
| 9 | Cas 2, chef de famille, quatre enfants (700 DT déduits) | imposable 18 976,800 ; impôt 249,517 ; CSS 15,814 ; net 1 541,069 | calcul de ce plan |
| 10 | Cas 1, plus un treizième mois de 2 000,000 | sur la prime : CNSS 193,600 ; impôt 525,760 (3 694,960 − 3 169,200) ; CSS 9,032 ; net 1 271,608 | calcul de ce plan ; méthode recoupée (art. 53-I) |
| 11 | Enseignant payé à l'heure au régime de 15 % : 18 h à 25,000 | brut 450,000 ; retenue 67,500 ; pas de CSS (hypothèse) ; CNSS selon `isCnssLiable` | calcul de ce plan ; régime recoupé pour un enseignant fonctionnaire, le reste au point 6 |
| 12 | Choix par date | SMIG 554,736 pour 2026-12 et 582,400 pour 2027-01 ; CSS selon le jour de paiement ; période 2025-12 refusée | valeurs datées |
| 13 | Contrat commencé le 24 novembre 2026, à 1 200,000 par mois | 7 jours sur 30 : base 280,000, avertissement `PARTIAL_MONTH` | calcul de ce plan, convention à valider |
| 14 | Mois entier de janvier 2027 payé 540,000 en tout, primes comprises | avertissement `UNDER_MINIMUM_WAGE` à 48 h, aucun à 40 h : vrai que l'on compare au SMIG seul ou au total du point 10 | valeurs datées |

### Task 10: Des millimes entiers

**Files:**
- Create: `packages/shared/src/payroll/millimes.ts`
- Test: `packages/shared/src/payroll/millimes.spec.ts`

**Interfaces:**
- Produces: `type Millimes = number` (entier) ; `type BasisPoints = number` (1 = 0,01 %) ; `toMillimes(text: string): Millimes` ; `fromMillimes(amount: Millimes): string` ; `shareOf(amount: Millimes, rate: BasisPoints): Millimes` ; `dividedBy(amount: Millimes, count: number): Millimes`.

- [ ] **Step 1: Essais qui échouent.** `toMillimes('1450.5')` vaut `1450500` ; quatre décimales, un texte qui n'est pas un montant ou un entier non sûr sont refusés ; `shareOf(582400, 968)` vaut `56376` ; un demi-millime monte (`shareOf(5, 1000)` vaut `1`) ; `dividedBy(3169200, 12)` vaut `264100` ; `fromMillimes(1235499)` vaut `'1235.499'`.
- [ ] **Step 2: Lancer** `pnpm --filter @ecole-saas/shared exec vitest run src/payroll`. Expected: FAIL.
- [ ] **Step 3: Implémenter**, sans une multiplication à virgule : un taux est un nombre entier de dix-millièmes. Relancer. Expected: PASS.

### Task 11: Les valeurs légales, datées, avec leur texte

**Files:**
- Create: `packages/shared/src/payroll/legal/dated.ts`, `legal/2025-01-01.ts` (l'état du droit à cette date : barème, frais, déductions, CNSS, CSS, 15 %, TFP, FOPROLOS, indemnités du salarié payé au SMIG), `legal/2026-01-01.ts` (SMIG, CSS prorogée), `legal/2027-01-01.ts` (SMIG, CSS à un point), `legal/2028-01-01.ts` (SMIG), `legal/index.ts`
- Test: `packages/shared/src/payroll/legal/legal-values.spec.ts`

**Interfaces:**
- Produces: `interface LegalValue<T> { id: string; value: T; from: string; criterion: 'PERIOD' | 'PAYMENT_DAY'; basis: string; source: string; status: 'CONFIRMED' | 'TO_CONFIRM' }` ; `RULES_VERSION` ; `EARLIEST_PERIOD = '2026-01'` ; `legalValuesAt({ period, paymentDay }): LegalValues`, qui lève `NoLegalValueError`. Le premier fichier porte l'état du droit à sa date, chacun des suivants ce qui change à la sienne ; une valeur tient jusqu'à ce qu'un fichier plus récent la remplace. La période choisit la CNSS et le SMIG ; le jour de paiement choisit la CSS, le barème et les déductions.

- [ ] **Step 1: Essais qui échouent.** Chaque valeur du tableau ci-dessus et les deux indemnités du point 10, une à une. La CSS vaut 50 dix-millièmes pour un paiement du 2026-12-31 et 100 pour un paiement du 2027-01-01 ; le SMIG et la CNSS suivent la période. Une date qu'aucune valeur ne couvre lève l'erreur. Chaque valeur a son `basis`, sa `source`, son `criterion` et son `status`. Un instantané des valeurs avec `RULES_VERSION` : en changer une sans changer la version échoue.
- [ ] **Step 2: Lancer.** Expected: FAIL.
- [ ] **Step 3: Implémenter.** Au-dessus de chaque valeur, un commentaire nomme la loi et l'article, et la ligne du document du droit applicable (A4, B16, D1…). Aucune valeur n'est déduite d'une autre : le SMIG du mois et celui de l'heure sont deux données. Relancer. Expected: PASS.

### Task 12: L'impôt de l'année et les cotisations

**Files:**
- Create: `packages/shared/src/payroll/types.ts`, `annual-tax.ts`, `contributions.ts`
- Test: `packages/shared/src/payroll/annual-tax.spec.ts`, `contributions.spec.ts`

**Interfaces:**
- Produces: `incomeTaxOn(taxable, scale): Millimes` ; `solidarityOn(taxable, rule): Millimes` ; `familyDeduction(family, rules): Millimes` ; `taxableIncome({ grossTaxable, socialContributions, family }, legal): Millimes` ; `contributionsOn(base, rates): ComputedLine[]` ; `interface ComputedLine { code: string; base: Millimes; rate: BasisPoints | null; amount: Millimes }`.

- [ ] **Step 1: Essais qui échouent.** Impôt cumulé au sommet de chaque tranche : 750, 3 250, 6 250, 9 550, 13 150, 20 750. Exemples 4 et 5. Dix pour cent de 21 676,800 font 2 167,680, ramenés à 2 000. Sans la qualité de chef de famille, des enfants ne déduisent rien ; avec elle et quatre enfants, 700 ; le cinquième n'ajoute rien ; si l'un des quatre est étudiant, 1 600 ; un cinquième enfant, infirme, ajoute 2 000. Sur 2 000,000, l'employeur doit 331,400 et 10,000.
- [ ] **Step 2: Lancer.** Expected: FAIL.
- [ ] **Step 3: Implémenter**, puis relancer. Expected: PASS.

### Task 13: `computePayslip`

**Files:**
- Create: `packages/shared/src/payroll/compute-payslip.ts`, `base-salary.ts`, `packages/shared/src/payroll/index.ts`
- Test: `packages/shared/src/payroll/published-examples.spec.ts`, `compute-payslip.spec.ts`, `base-salary.spec.ts`
- Modify: `packages/shared/src/index.ts`

**Interfaces:**
- Consumes: `LegalValues`, `taxableIncome`, `incomeTaxOn`, `solidarityOn`, `contributionsOn`.
- Produces: `computePayslip(input: PayslipInput, legal: LegalValues): PayslipResult`.
  - `PayslipInput` : `period`, `paymentDay`, `employer { weeklyHours: 40 | 48, workAccidentRate: BasisPoints | null, owesTrainingTax, owesHousingFund }`, `employee { taxRegime: 'SCALE' | 'FLAT_15', isCnssLiable, isHeadOfFamily, dependentChildren, studentChildren, disabledChildren }`, `segments: PaySegment[]`, `items: PayItem[]`.
  - `PaySegment` : `{ coveredDays, monthlySalary }` ou `{ hourlyRate, minutes }`. `PayItem` : `code`, `kind: 'EARNING' | 'DEDUCTION'`, `amount`, `isContributory`, `isTaxable`, `isExceptional`.
  - `PayslipResult` : `rulesVersion`, `gross`, `contributoryBase`, `taxableYear`, `net`, `lines` et `employerLines` (`ComputedLine[]`), `warnings: ('PARTIAL_MONTH' | 'UNDER_MINIMUM_WAGE')[]`, `missing: string[]`.

- [ ] **Step 1: Essais qui échouent.** Les exemples 1 à 3 et 6 à 14, au millime. Un seul jour couvert de février 2026 à 900,000 donne une base de 32,143. Le brut moins les retenues fait le net. Le même appel rend le même résultat et ne modifie pas ce qu'il reçoit. Chaque montant rendu est un entier sûr. Sans taux d'accidents du travail, aucune ligne et `missing: ['workAccidentRate']`. Une école non assujettie n'a ni TFP ni FOPROLOS. `UNDER_MINIMUM_WAGE` compare la rémunération totale d'un mois entier au total du salarié payé au SMIG (point 10), et un taux horaire au SMIG de l'heure. Un élément non cotisable ou non imposable reste hors de sa base. Une avance saisie baisse le net et rien d'autre.
- [ ] **Step 2: Lancer.** Expected: FAIL.
- [ ] **Step 3: Implémenter**, en fonctions de moins de 50 lignes, dans l'ordre de la spec : base des segments, brut, cotisations du salarié, retenue d'impôt (barème, puis différence avec et sans pour un élément exceptionnel, ou 15 % du montant total), CSS, net, charges de l'employeur, avertissements.
- [ ] **Step 4: Relancer.** Expected: PASS. `rg "computePayslip|legalValuesAt" apps` ne trouve rien.

### Task 14: La table à valider, la décision écrite, la clôture

**Files:**
- Create: `docs/payroll/table-a-valider.md`, `docs/adr/0025-payroll-from-dated-legal-values.md` (s'il n'a pas été écrit à la validation de la spec)
- Test: `packages/shared/src/payroll/legal/legal-values.spec.ts` (chaque `id` du code figure à la table, avec le même état)
- Modify: `docs/roadmap.md`

- [ ] **Step 1: Table** `docs/payroll/table-a-valider.md`, à imprimer pour l'expert-comptable : une ligne par valeur du code (identifiant, valeur, jour d'effet, critère, texte, source, état), les dix points à trancher, les quatorze exemples, une case pour son nom et la date. Elle dit en tête qu'aucun texte officiel n'a été ouvert et que « confirmé » veut dire recoupé sur des extraits ; chaque ligne renvoie à celle du document du droit applicable (`docs/payroll/droit-applicable-tunisie.md`), que l'expert-comptable signe avec elle.
- [ ] **Step 2: ADR 0025** (spec, §4.2) : des valeurs datées plutôt que des constantes ; un moteur pur, dans `packages/shared`, en millimes entiers ; la version des règles, que la fiche gardera en V3.
- [ ] **Step 3: Contrôle.** `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` : verts.
- [ ] **Step 4: PR vers `fatma`**, CI verte, fusion. Rien ne change pour une école : la recette de préprod se limite à une connexion de démonstration et à une fiche ouverte.
- [ ] **Step 5: Récapitulatif et arrêt.** La table part chez l'expert-comptable du propriétaire, qui la valide en entier. V3 ne branche le moteur pour une école réelle qu'après cette validation, chaque valeur `TO_CONFIRM` étant tranchée ou corrigée.

---

## Self-Review

- **Couverture de la spec** : §8, V0 → tâches 1 à 9 ; §8, V1 et §6 → tâches 10 à 14 ; §4.1, principes 1 et 2 → tâches 10 à 13 ; §11, « chaque défaut a un essai qui échouait avant sa correction » → première étape de chaque tâche. Un écart avec la spec, le simulateur, est dit en tête et attend un accord.
- **Ce que V0 ne règle pas** : des défauts graves de l'audit attendent une migration : le salaire daté, l'identité légale et l'employé sans accès en V2, l'identité figée et les versions annulées en V3. V0 les signale à l'écran ou les liste, sans prétendre les corriger.
- **Cohérence des interfaces** : `staff-file-limits.ts` naît en tâche 1 et sert aux tâches 2, 6 et 7 ; `partialMonth` (tâche 1) porte le même nom que l'avertissement du moteur (tâche 13) ; `employeeTurn` (tâche 3) est pris par `closeStaffFile` ; les sujets d'avis de la tâche 4 ont leurs pages vérifiées par les essais du site et du téléphone. `Millimes` et `BasisPoints` (tâche 10) servent aux tâches 11 à 13 ; `LegalValues` (11) est l'argument de `computePayslip` (13) ; les identifiants des valeurs (11) sont ceux de la table (14).
- **Review Focus** : ligne 1 en tâches 1 à 3 ; 2 en tâches 2 et 3 ; 3 et 4 en tâche 4 ; 5 en tâche 5 ; 6 en tâches 1 à 4 ; 7 en tâche 13 ; 8 en tâches 10 et 13 ; 9 en tâche 11.
- **Contraintes** : aucune migration, aucun fichier sous `.github/workflows/`, `package.json` racine intact, routes de facturation intactes, code d'isolation entre écoles intact : aucune table nouvelle, et un essai d'isolation de plus pour une table existante (tâche 8).
- **Valeurs légales** : chacune vient du relevé du droit avec son verdict. Les montants marqués « calcul de ce plan » sont des applications de ces règles, à refaire par l'expert-comptable.
- **Points laissés ouverts** : le simulateur de V1 ; deux contrats simultanés pour une même personne deviennent impossibles, et un CDD a toujours une fin, même quand elle n'est pas connue à la signature (à confirmer par le propriétaire) ; les trois bornes des congés sont un choix de produit ; les phrases en arabe, en anglais et en espagnol sont à relire par un lecteur de la langue ; les dix points de l'expert-comptable.
