# 0012 — V6 Pédagogie + Bulletins PDF

**Date:** 2026-05-26 · révisé le 2026-12-23 (moyennes pondérées, règles de saisie, bulletins émis)
**Status:** Accepted (D32)
**Deciders:** User

## Context

Klasso a, à la fin V4, des classes + EDT mais aucun module de notation. V6
introduit le gradebook (Subject, GradePeriod, Evaluation, Grade) ainsi que la
génération de bulletins PDF par élève + période.

## Decision

### Models V6 (D32 lock — server-side PDF via @react-pdf/renderer)

- **`Subject`** — matière référencée par tenant. Unique `(tenantId, name)`. Une matière qui a servi (évaluations, devoirs) ne se supprime pas (`SUBJECT_IN_USE`), elle s'archive (`deletedAt`) : plus proposée ni affectée à un enseignant, elle garde son nom à côté de ses notes et son poids dans les moyennes. Recréer une matière sous un nom archivé la restaure. Archivage, restauration, suppression et changement de coefficient sont tracés.
- **`GradePeriod`** — période de notation (T1/T2/T3 ou S1/S2). Unique `(tenantId, schoolYear, name)`. `isClosed=true` fige les évaluations et les notes de la période (voir « Règles de saisie ») ; un bulletin peut encore être émis.
- **`Evaluation`** — un contrôle / devoir d'une classe + matière dans une période. `maxScore` libre (échelle quelconque). **Pas de coefficient en V6** (V6-B pour pondération).
- **`Grade`** — note d'un élève à une évaluation. Unique `(evaluationId, studentId)`. `0 ≤ score ≤ evaluation.maxScore`.
- **`Bulletin`** — snapshot Json + métadonnées de génération pour un (élève, période). Unique `(studentId, gradePeriodId)`.

Rejected — modèles plus granulaires (TermAverage, SubjectAverage tables matérialisées) : surcoût migrations sans bénéfice V6, calculs simples à la volée et snapshotés dans `Bulletin.data`.

### Rendu PDF — @react-pdf/renderer (D32 lock)

- Bibliothèque retenue : `@react-pdf/renderer` ^4.x. Server-side, JSX-like, ~200KB, fonctionne sur Railway et Vercel runtime Node.
- `BulletinPdfService.render(cards)` enveloppe `renderToBuffer()`, une page par bulletin. Template React dans `bulletins/templates/bulletin-document.tsx`.
- Arabe : les primitives viennent de `loadReactPdf()` (`apps/api/src/common/pdf/react-pdf.ts`), partagé par tous les PDF, dont le `Text` prend une police arabe dès qu'un texte en contient. Un `Text` ne contient jamais un autre `Text`, et un nombre à deux parties (« 2026-2027 ») a sa propre ligne : à côté de l'arabe, il s'afficherait à l'envers.
- Le PDF est retourné directement (`Content-Type: application/pdf`) dans la réponse `POST /bulletins/generate` — pas de stockage R2 obligatoire en V6 (V6-B).

Rejected — `puppeteer` / `playwright` (lourd Chromium, problématique serverless), `pdfkit` (bas niveau, mauvais layout), wkhtmltopdf (binaire système).

### Calcul des moyennes

*Révisé le 2026-12-23 : les coefficients saisis par l'école étaient ignorés, et deux écrans utilisaient deux formules différentes.*

Un seul module calcule les moyennes, `apps/api/src/evaluations/averages.ts`. Le bulletin, la page Notes des parents et les statistiques de l'enseignant et de la direction passent tous par lui : les mêmes notes donnent partout le même chiffre.

- Moyenne d'une matière = moyenne de `(score / maxScore) * 20` : chaque évaluation compte autant, quel que soit son barème (10/10 et 10/20 → 15).
- Moyenne générale = `Σ(moyenne × coefficient) / Σ(coefficients)`, sur les seules matières qui ont une note (16 coef. 4 et 6 coef. 1 → 14).
- Une évaluation sans barème utilisable (`maxScore = 0`) et une matière de coefficient nul sont ignorées. Sans aucune note, la moyenne est `null`, jamais 0.
- L'arrondi à deux décimales vient en dernier : la moyenne générale part des moyennes exactes, pas des moyennes affichées.
- Le coefficient est enregistré dans `Bulletin.data` et imprimé. Les bulletins émis avant cette révision n'en ont pas : ils sont réimprimés tels qu'ils étaient, sans colonne « Coef. » ni nouveau calcul.
- Le coefficient appartient à la matière, pas au niveau : une matière enseignée en CP et en CM2 a le même poids dans les deux.

### Période en cours et élèves d'une classe

*Révisé le 2026-12-23.*

- La période en cours est celle qui contient aujourd'hui dans le fuseau de l'école, sinon la dernière commencée, sinon la première à venir (`grade-periods/current-term.ts`, règle partagée `currentPeriod`). « Ouverte » ne veut rien dire : une école crée ses trois trimestres en septembre. Tout chiffre est affiché avec le nom de sa période.
- L'appartenance à une classe se lit sur `Student.classId`, jamais sur le texte `classroom` : les noms de classe reviennent chaque année. Les notes suivent l'élève, pas la classe : un changement de classe n'efface rien.

### Règles de saisie

*Ajouté le 2026-12-23.*

- **Période clôturée = figée, pour tous.** Créer, modifier, déplacer ou supprimer une évaluation, et saisir, corriger ou effacer une note, est refusé (`PERIOD_CLOSED`). Pour corriger, la direction rouvre la période : clôture et réouverture sont tracées (`period.closed`, `period.reopened`) avec le nombre de bulletins déjà émis.
- **Année scolaire d'une période** = celle de son premier jour, à partir d'août (règle partagée `schoolYearOf`), sauf si l'école en choisit une autre.
- **Barème définitif dès la première note** (`EVALUATION_HAS_GRADES`), à la hausse comme à la baisse : 14/20 deviendrait 14/40 sans que personne ne le voie.
- **Évaluation et classe de la même année** (`PERIOD_YEAR_MISMATCH`) : la feuille de notes d'une classe ne propose que les périodes de son année.
- **Une note est pour un élève de la classe** (`STUDENT_NOT_IN_CLASS`) ; une note existante reste corrigeable après un changement de classe.
- **Tout laisse une trace** dans `audit_logs`, dans la même transaction que l'action : `grade.created`, `grade.updated`, `grade.deleted` (note avant et après), `evaluation.updated`, `evaluation.deleted` (avec toutes les notes supprimées, pour pouvoir les ressaisir). Enregistrer deux fois la même note n'écrit rien et ne notifie personne.

### Bulletins émis

*Ajouté le 2026-12-23 : le PDF était recalculé à chaque téléchargement, le bulletin remis à une famille changeait donc après coup.*

- **Émettre, c'est enregistrer.** `POST /bulletins/generate` écrit le contenu du bulletin dans `Bulletin.data`. Le PDF d'un bulletin émis est imprimé à partir de ce contenu, pour tout le monde : une note corrigée, un changement de classe ou de nom, le départ de l'élève n'y changent rien. La date imprimée est celle de l'émission, dans le fuseau de l'école.
- **Une famille ne voit que des bulletins émis** (`BULLETIN_NOT_ISSUED` sinon), le personnel aussi. La direction et les enseignants gardent un aperçu calculé sur les notes du jour, marqué « Aperçu, non émis ».
- **Émettre à nouveau** remplace le bulletin et trace `bulletin.reissued` avec ce que disait le précédent (date, auteur, moyennes). Si rien n'a changé, la date et l'auteur restent les premiers et rien n'est tracé.
- **Pas de bulletin vide** (`NO_GRADES_IN_PERIOD`).
- La classe imprimée est celle où l'élève a été noté pendant la période, pas sa classe d'aujourd'hui.
- Un bulletin émis dont les notes ont changé depuis est signalé « à émettre à nouveau » (`OUTDATED`) à l'école ; il n'est remplacé que si la direction le demande nommément.
- Le contenu enregistré est validé à la lecture (Zod) : une ligne illisible donne `BULLETIN_UNREADABLE`, jamais un PDF faux.

### API surface

```
GET    /api/subjects                              list (RW SCHOOL_ADMIN, R TEACHER+STAFF) ; ?includeArchived=true pour les paramètres
POST   /api/subjects                              create (SCHOOL_ADMIN)
PATCH  /api/subjects/:id                          update, archive ou restaure (archived: true | false)
DELETE /api/subjects/:id                          delete, seulement si rien ne l'utilise

GET    /api/grade-periods                         list (?schoolYear=)
POST   /api/grade-periods                         create (SCHOOL_ADMIN)
PATCH  /api/grade-periods/:id                     update, ou rouvre (isClosed: false)
POST   /api/grade-periods/:id/close               close period
DELETE /api/grade-periods/:id                     delete, refusé si la période contient des évaluations ou des bulletins

GET    /api/evaluations                           page of tests, année en cours par défaut (?classId, ?gradePeriodId, ?subjectId, ?schoolYear, ?page, ?pageSize) ; un TEACHER ne reçoit que ses classes
GET    /api/evaluations/grid                      feuille de notes d'une classe (?classId, ?gradePeriodId) : élèves, évaluations, notes, droit d'écriture
GET    /api/evaluations/my-grades                 PARENT : moyennes de ses enfants (?gradePeriodId, période en cours par défaut)
GET    /api/evaluations/my-classes                TEACHER : avancement de ses classes, période en cours
GET    /api/evaluations/admin-perf                SCHOOL_ADMIN : moyennes par classe, période en cours
POST   /api/evaluations                           create (SCHOOL_ADMIN, TEACHER on own classes)
GET    /api/evaluations/:id                       detail + élèves + grades
PATCH  /api/evaluations/:id                       update
DELETE /api/evaluations/:id                       delete
PUT    /api/evaluations/:id/grades                upsert grade for one student
DELETE /api/evaluations/:id/grades/:studentId     delete grade

GET    /api/bulletins                             une classe et une période (?classId, ?gradePeriodId) : élèves et état de leur bulletin
GET    /api/bulletins/my-children                 PARENT : bulletins émis de ses enfants
GET    /api/bulletins/class-pdf                   tous les bulletins émis d'une classe, en un fichier (?classId, ?gradePeriodId)
POST   /api/bulletins/generate                    émet le bulletin d'un élève (SCHOOL_ADMIN), renvoie le PDF
POST   /api/bulletins/generate-class              émet les bulletins manquants d'une classe, ou ceux des élèves nommés (SCHOOL_ADMIN)
GET    /api/bulletins/:studentId/:periodId/pdf    le bulletin émis, sinon un aperçu (SCHOOL_ADMIN, TEACHER)
GET    /api/bulletins/:studentId/:periodId/latest date et auteur de l'émission (404 si rien n'est émis)
```

### Tenant isolation

Chaque table V6 a `tenantId` et toutes les queries forcent `tenantId: user.tenantId`. Aucun endpoint cross-tenant — SUPER_ADMIN reporté V11.

### TEACHER scope

Les TEACHER ne peuvent créer/modifier les Evaluation et Grade que sur les Class
où ils ont une ligne `ClassTeacher` (peu importe la matière de cette ligne — granularité
par matière sera V6-B).

## Consequences

**Positive :**
- Stack PDF minimal, déployable partout où Node tourne.
- Le contenu enregistré dans `Bulletin.data` est réimprimé à l'identique après l'émission.
- Modèles isolés des modèles V1–V4 — pas de migration risquée des données existantes.

**Negative :**
- Pas de commentaires textuels enseignant (V6-B).
- Pas de notifications parents quand un bulletin est publié (V9 multi-canal).


## V6 explicit out-of-scope (V6-B / V9)

- Coefficient par évaluation (V6-B)
- Commentaire enseignant sur bulletin (V6-B)
- Notifications push/email parents (V9)
- Persona TEACHER : page "Mes classes" + raccourci saisie (V6-B / V4-B)
- Upload R2 du PDF + URL persistée (V6-B)


## References

- Migration: `apps/api/prisma/migrations/20260526230000_v6_pedagogy_bulletins/`
- Backend: `apps/api/src/subjects/`, `grade-periods/`, `evaluations/`, `bulletins/`
- PDF template: `apps/api/src/bulletins/templates/bulletin-document.tsx`
- Frontend: `apps/web/app/[locale]/(app)/classes/[id]/grades/`, `students/[id]/bulletin/`
- Proxies: `apps/web/app/api/{subjects,grade-periods,evaluations,bulletins}/[...action]/route.ts`
- Plan: `docs/superpowers/plans/2026-05-26-v6-pedagogy-bulletins.md`
