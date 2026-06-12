# Spec maître — Parité EducaKids (chantiers G1→G8)

> Design document. Issu de l'audit `docs/migration/AUDIT_KLASSO_VS_EDUCAKIDS.md`.
> Décisions transversales validées le 2026-06-12 : **parité quasi-complète**, **web + mobile**, **SMS Orange inclus**, **1 spec maître + annexes**.
> Chaque chantier (annexe) est un sous-système indépendant : il produit un logiciel testable et déployable seul, et donnera lieu à son propre plan d'implémentation (`writing-plans`) puis sa PR.

---

## 0. Conventions transversales (s'appliquent aux 8 annexes)

Ces règles sont **factuelles**, tirées du code existant. Toute annexe les présuppose et ne les re-décrit pas.

### 0.1 Données & schéma Prisma
- **IDs** : `String @id`, générés en service via `createId()` de `@paralleldrive/cuid2`. **Jamais** `@default(cuid())`.
- **Argent** : `Decimal @db.Decimal(10, 3)`, devise `String @default("TND")`.
- **Dates** : `DateTime @db.Date` pour les dates pures (naissance, jour de réservation), `DateTime` sinon.
- **Soft-delete** : `deletedAt DateTime?` sur toute entité métier supprimable ; les requêtes filtrent `deletedAt: null`.
- **Méta** : `createdAt DateTime @default(now())`, `updatedAt DateTime @updatedAt`.
- **Réconciliation import** : `externalRef String?` (indexé) sur les entités importées depuis EducaKids (Student, User, Invoice, Payment, et toute table recevant des données legacy).

### 0.2 Multi-tenant (R10 — critique)
- Tout modèle porte `tenantId String` + relation `tenant Tenant @relation(..., onDelete: Cascade)`.
- Chaque nouveau modèle scoped est **ajouté à `TENANT_SCOPED_MODELS`** dans `apps/api/src/common/prisma/tenant.extension.ts` (sinon le test garde-fou `tenant-scoped-models.spec.ts` échoue en CI).
- Chaque nouvelle table tenant-scopée a un **test d'isolation e2e** (`multi-tenant-isolation.e2e-spec.ts` ou un `<feature>.e2e-spec.ts` dédié) prouvant l'absence de fuite cross-tenant.

### 0.3 Auth & rôles
- Rôles : `SUPER_ADMIN, COMMERCIAL, SCHOOL_ADMIN, TEACHER, PARENT, STAFF`.
- Guards `@Roles(...)` existants. Règle parent : un PARENT ne voit **que ses propres enfants** (filtre via `ParentStudent`).
- Validation d'entrée : `class-validator` sur tous les DTO API ; Zod côté web.

### 0.4 Notifications & SMS
- **In-app + email + push** : via `NotificationFanoutService.deliver({ tenantId, userId, type, title, body, emailSubject?, ctaLabel?, ctaPath?, data? })`.
- **SMS** : `SmsService.send(to: string|null, body: string): Promise<SmsResult>` (Orange Tunisie, best-effort non bloquant, déjà câblé). Désactivé proprement si credentials absents.
- **Nouveau** : ajouter une variante `deliverWithSms(...)` dans le fanout (ou un appel `SmsService.send` explicite après `deliver`) pour les events à fort enjeu (rappel impayé, confirmation/rappel RDV). Ajouter les types `NotificationType` manquants : `PAYMENT_REMINDER`, `APPOINTMENT`, `OBSERVATION`, `CANTEEN`, `ACTIVITY_REPORT`.
- **Historique SMS** : nouveau modèle léger `SmsLog` (voir §0.8) — EducaKids avait `HistoSMS`, Klasso n'a aucun historique aujourd'hui.

### 0.5 Fichiers & PDF
- **Upload média** (photos/vidéos observations, pièces jointes) : `R2Service.signedPutUrl(key, contentType, expiresInSeconds=300, bucket?)`. Le client uploade en PUT direct vers l'URL signée, puis renvoie la `key`/URL publique à l'API.
- **Génération PDF** : réutiliser le pattern de `BulletinPdfService.render(props): Promise<Buffer>` (import ESM dynamique de `@react-pdf/renderer`, `pdf.renderToBuffer(element)`). Chaque PDF a son `*-pdf.service.ts` + un dossier `templates/`.

### 0.6 Web back-office
- Pages sous `apps/web/app/[locale]/(app)/<feature>/`. i18n next-intl (fr/en/ar/es + RTL).
- Design system V7 « Médina » — **skill `frontend-design` obligatoire** avant toute UI.
- États obligatoires : loading (skeleton), erreur (retry), vide (informatif). WCAG 2.1 AA.

### 0.7 Mobile (Expo)
- Routes sous `apps/mobile/app/(app)/` : features admin/staff sous `manage/`, features parent sous `parent/`.
- Navigation rôle-aware via `MobileTabBar` ; tous les écrans déclarés dans `(app)/_layout.tsx`.
- API : `fetchApi<T>(path, options?, withAuth?)` + hooks TanStack Query dans `apps/mobile/lib/api/<feature>.ts`.

### 0.8 Modèle partagé `SmsLog` (pré-requis G2/G6, utile partout)
```prisma
enum SmsStatus { SENT  FAILED  SKIPPED }

model SmsLog {
  id         String    @id
  tenantId   String
  toMasked   String    // n° masqué (4 derniers chiffres) — pas de PII complète
  body       String    @db.Text
  status     SmsStatus
  context    String?   // ex. "payment_reminder", "appointment_confirm"
  relatedId  String?   // id de l'entité source (FeeAssignment, Appointment...)
  createdAt  DateTime  @default(now())
  tenant     Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  @@index([tenantId, createdAt])
  @@map("sms_logs")
}
```
`SmsService` est étendu pour écrire un `SmsLog` après chaque envoi (succès/échec/skip). Ajout à `TENANT_SCOPED_MODELS`.

### 0.9 Tests (chaque annexe)
- **Unit** (Vitest API) : logique métier pure (calcul d'écart caisse, génération échéancier, statut impayé…).
- **e2e** (`apps/api/test/<feature>.e2e-spec.ts`) : CRUD + rôles + **isolation multi-tenant**.
- **Web** : Playwright sur le flux critique du chantier.
- Coverage ≥ 70 % du code applicatif.

---

## 1. Vue d'ensemble des 8 chantiers

| # | Annexe | Module API | Nouveaux modèles Prisma | Prio | Effort |
|---|---|---|---|---|---|
| G1 | Caisse & dépenses | `cash-register` | CashRegisterSession, CashMovement, Expense, Supplier | P0 | L |
| G2 | Référentiel de frais | `billing` (étend) | FeeType, FeeAssignment, FeeInstallment | P0 | M |
| G3 | Observations | `observations` | Observation, ObservationMedia | P1 | M |
| G4 | Cantine (réservation) | `canteen` (étend) | Dish, CanteenReservation | P1 | M |
| G5 | Rapports d'activité PDF | `activities` (étend) | ActivityReport | P2 | S |
| G6 | Rendez-vous parents | `appointments` | AppointmentType, AppointmentSlot, Appointment | P2 | M |
| G7 | Passage de classe | `classes` (étend) | (aucun ; ClassPromotionLog optionnel) | P2 | S |
| G8 | Circulaires + calendrier | `announcements` (étend) | SchoolCalendarEvent (+ champs Announcement) | P3 | S |

**Ordre d'exécution recommandé** : import socle (élèves/profs/classes) → G2 → import paiements → G1 → G3 → G4 → G5 → G6 → G7 → G8.

Chaque annexe ci-dessous est autonome : modèles, endpoints, écrans web + mobile, tests, cas limites.

---

# Annexe G1 — Caisse, dépenses, fournisseurs (P0)

**But.** Tenir une caisse journalière (ouverture/clôture avec écart), enregistrer les dépenses et les fournisseurs, relier les encaissements aux paiements existants. Remplace `caissefinal`, `ChargeCaisse`, `Historique_Fermeture`, `depense*`, `fournisseur`, `Bordereaux`, `livrer*` d'EducaKids.

**Module.** `apps/api/src/cash-register/`

### Modèles
```prisma
enum CashSessionStatus { OPEN  CLOSED }
enum CashMovementKind  { INCOME  EXPENSE }

model CashRegisterSession {
  id             String    @id
  tenantId       String
  openedById     String
  openedAt       DateTime  @default(now())
  openingFloat   Decimal   @db.Decimal(10, 3)
  closedById     String?
  closedAt       DateTime?
  countedAmount  Decimal?  @db.Decimal(10, 3)   // saisi à la clôture (comptage physique)
  expectedAmount Decimal?  @db.Decimal(10, 3)   // floor + INCOME - EXPENSE
  variance       Decimal?  @db.Decimal(10, 3)   // countedAmount - expectedAmount
  status         CashSessionStatus @default(OPEN)
  notes          String?   @db.Text
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  tenant         Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  movements      CashMovement[]
  @@index([tenantId, status])
  @@index([tenantId, openedAt])
  @@map("cash_register_sessions")
}

model CashMovement {
  id         String   @id
  tenantId   String
  sessionId  String
  kind       CashMovementKind
  amount     Decimal  @db.Decimal(10, 3)
  label      String
  paymentId  String?  // lien vers Payment existant (encaissement scolarité)
  expenseId  String?  // lien vers Expense (décaissement)
  createdById String
  createdAt  DateTime @default(now())
  tenant     Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  session    CashRegisterSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  @@index([tenantId, sessionId])
  @@map("cash_movements")
}

model Supplier {
  id        String   @id
  tenantId  String
  name      String
  phone     String?
  email     String?
  taxId     String?  // matricule fiscal
  notes     String?  @db.Text
  deletedAt DateTime?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  tenant    Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  expenses  Expense[]
  @@index([tenantId, name])
  @@map("suppliers")
}

model Expense {
  id         String   @id
  tenantId   String
  supplierId String?
  category   String   // fournitures, salaires, loyer, maintenance, autre
  amount     Decimal  @db.Decimal(10, 3)
  paidAt     DateTime @db.Date
  method     String   // "cash" | "cheque" | "bank_transfer"
  reference  String?  // n° chèque / virement
  notes      String?  @db.Text
  recordedById String
  deletedAt  DateTime?
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  tenant     Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  supplier   Supplier? @relation(fields: [supplierId], references: [id], onDelete: SetNull)
  @@index([tenantId, paidAt])
  @@index([tenantId, category])
  @@map("expenses")
}
```
> `Payment` reçoit un champ optionnel `cashSessionId String?` pour rattacher un encaissement espèce à la session ouverte. Migration backward-compat (nullable).

### Règles métier
- **Une seule session OPEN par tenant** à la fois (contrôle applicatif ; rejet 409 si ouverture alors qu'une est déjà ouverte).
- À l'enregistrement d'un `Payment` méthode `cash`, si une session est ouverte, créer automatiquement un `CashMovement(INCOME)` lié.
- **Clôture** : `expectedAmount = openingFloat + Σ INCOME − Σ EXPENSE` ; `variance = countedAmount − expectedAmount` ; passage `CLOSED`, immuable ensuite.
- Une `Expense` payée en espèces sur une session ouverte crée un `CashMovement(EXPENSE)`.

### Endpoints (`/cash-register`, `/expenses`, `/suppliers`)
- `POST /cash-register/open` (SCHOOL_ADMIN/STAFF) — body `{ openingFloat, notes? }` → 409 si déjà ouverte.
- `GET /cash-register/current` — session ouverte + total mouvements live.
- `POST /cash-register/:id/movements` — ajout manuel (INCOME/EXPENSE hors paiement auto).
- `POST /cash-register/:id/close` — body `{ countedAmount, notes? }` → calcule écart.
- `GET /cash-register/closures` — historique clôtures paginé (remplace `Historique_Fermeture`).
- `GET /cash-register/:id` — détail session + mouvements + écart.
- `CRUD /expenses` (filtres : période, catégorie, fournisseur).
- `CRUD /suppliers`.

### Web
- `(app)/caisse/` : encart « Caisse du jour » (ouverte/fermée, floor, total encaissé, total dépensé, attendu), bouton Ouvrir/Clôturer (modale comptage), ruban des mouvements.
- `(app)/caisse/closures/` : historique des clôtures (date, opérateur, attendu, compté, écart).
- `(app)/expenses/` : liste + création dépense (catégorie, montant, méthode, fournisseur).
- `(app)/suppliers/` : annuaire fournisseurs.

### Mobile
- `manage/finance/cash` : consultation caisse du jour + clôture (admin/staff). Dépenses/fournisseurs en consultation ; création web-first (saisie lourde).

### Tests
- Unit : calcul `expectedAmount`/`variance` ; refus double session OPEN ; auto-mouvement sur paiement cash.
- e2e : ouverture→encaissements→clôture, isolation tenant, immuabilité post-clôture.

### Cas limites
- Paiement cash hors session ouverte → autorisé, sans mouvement (warning UI « caisse fermée »).
- Suppression d'une dépense liée à une session clôturée → interdite (soft-delete refusé si session CLOSED).

---

# Annexe G2 — Référentiel de frais & affectation (P0)

**But.** Catalogue de frais réutilisable (scolarité/divers/optionnels), affectation en masse aux élèves avec échéancier et avances, tableau de bord des impayés, génération d'`Invoice`. Remplace `frais-standard/divers/optionnel`, `affecte-frais`, `Avancepaiement`, `recherche-nonpaye*`, `ConfigurationPaiement`.

**Module.** étend `apps/api/src/billing/`

### Modèles
```prisma
enum FeeCategory       { STANDARD  DIVERS  OPTIONNEL }
enum FeeRecurrence     { ONCE  MONTHLY  TERM  YEARLY }
enum FeeAssignmentStatus { DUE  PARTIAL  PAID  CANCELLED }
enum InstallmentStatus { PENDING  PAID  OVERDUE }

model FeeType {
  id            String   @id
  tenantId      String
  name          String   // "FRAIS SCOLARITE", "CANTINE", "TRANSPORT", "INSCRIPTION"
  category      FeeCategory
  defaultAmount Decimal  @db.Decimal(10, 3)
  recurrence    FeeRecurrence @default(YEARLY)
  level         String?  // niveau cible (ex. "3ans","4ans","prépa") ; null = tous
  schoolYear    String
  active        Boolean  @default(true)
  deletedAt     DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  assignments   FeeAssignment[]
  @@index([tenantId, schoolYear, category])
  @@map("fee_types")
}

model FeeAssignment {
  id            String   @id
  tenantId      String
  studentId     String
  feeTypeId     String
  schoolYear    String
  totalAmount   Decimal  @db.Decimal(10, 3)   // peut surcharger defaultAmount
  advanceAmount Decimal  @default(0) @db.Decimal(10, 3) // Avancepaiement
  status        FeeAssignmentStatus @default(DUE)
  externalRef   String?  // réconciliation import
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  feeType       FeeType  @relation(fields: [feeTypeId], references: [id], onDelete: Restrict)
  installments  FeeInstallment[]
  @@unique([studentId, feeTypeId, schoolYear], name: "unique_fee_per_student_year")
  @@index([tenantId, status])
  @@map("fee_assignments")
}

model FeeInstallment {
  id           String   @id
  tenantId     String
  assignmentId String
  label        String   // "Septembre", "Tranche 1"
  dueDate      DateTime @db.Date
  amount       Decimal  @db.Decimal(10, 3)
  invoiceId    String?  // Invoice générée pour cette échéance
  status       InstallmentStatus @default(PENDING)
  createdAt    DateTime @default(now())
  tenant       Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  assignment   FeeAssignment @relation(fields: [assignmentId], references: [id], onDelete: Cascade)
  @@index([tenantId, dueDate, status])
  @@map("fee_installments")
}
```

### Règles métier
- Affectation en masse : sélection (classe ou niveau) × `FeeType` → crée un `FeeAssignment` par élève (skip existants via `unique`).
- Échéancier : `installments` répartit `totalAmount − advanceAmount` sur N tranches datées (mensuel/trimestriel).
- Génération `Invoice` : chaque `FeeInstallment` peut générer une `Invoice` (réutilise le `billing` existant) ; statut installment dérivé des `Payment`.
- **Impayés** : `GET /billing/unpaid` agrège les installments `OVERDUE`/`PENDING` échus, filtrable par classe/élève/mois.
- **Rappels** : `POST /billing/unpaid/remind` envoie notif + **SMS Orange** au parent (via `SmsService` + `SmsLog`, type `PAYMENT_REMINDER`).

### Endpoints
- `CRUD /billing/fee-types`.
- `POST /billing/fee-assignments/bulk` — `{ feeTypeId, target: {classId|level}, schoolYear, amount?, installmentsPlan? }`.
- `GET /billing/fee-assignments` (filtres élève/classe/statut) · `PATCH`/`DELETE`.
- `POST /billing/fee-assignments/:id/installments/:iid/invoice` — génère l'`Invoice`.
- `GET /billing/unpaid` · `POST /billing/unpaid/remind`.

### Web
- `(app)/frais/types/` : référentiel des frais.
- `(app)/frais/affectation/` : assistant d'affectation en masse (classe/niveau → frais → échéancier → prévisualisation → commit).
- `(app)/frais/impayes/` : tableau de bord impayés + bouton « Relancer » (notif/SMS).

### Mobile
- `parent/payments` (existant) enrichi : voir frais affectés, échéancier, avances, statut.
- `manage/finance/unpaid` : consultation impayés + relance (admin).

### Tests
- Unit : répartition échéancier (arrondis Decimal 3), dérivation statut, dédupe affectation.
- e2e : bulk assign, génération invoice, impayés, isolation tenant. Mock `SmsService` pour la relance.

### Cas limites
- Avance > total → rejet validation.
- Frais déjà affecté → skip silencieux (rapport « N créés / M ignorés »).
- Remappage import : les `Invoice` importées (titre libre) sont rattachables a posteriori à un `FeeType` (champ `feeTypeId?` sur Invoice).

---

# Annexe G3 — Observations structurées (P1)

**But.** Observations pédagogiques catégorisées, individuelles ou multi-élèves, avec photos/vidéos, visibles parents. Remplace `ListObservations`, `ObservationToManyStudent`, `observationMultiple`, `observationMultiplevideo`.

**Module.** `apps/api/src/observations/`

### Modèles
```prisma
enum ObservationCategory { LANGAGE  MOTRICITE  SOCIAL  AUTONOMIE  COGNITIF  ARTISTIQUE  AUTRE }
enum ObservationMediaKind { PHOTO  VIDEO }

model Observation {
  id            String   @id
  tenantId      String
  studentId     String
  authorId      String
  category      ObservationCategory
  title         String
  content       String   @db.Text
  observedAt    DateTime
  visibleToParent Boolean @default(true)
  batchId       String?  // regroupe les observations créées en masse (même saisie)
  deletedAt     DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  media         ObservationMedia[]
  @@index([tenantId, studentId, observedAt])
  @@index([tenantId, category])
  @@map("observations")
}

model ObservationMedia {
  id            String   @id
  tenantId      String
  observationId String
  kind          ObservationMediaKind
  url           String   // R2 public URL
  createdAt     DateTime @default(now())
  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  observation   Observation @relation(fields: [observationId], references: [id], onDelete: Cascade)
  @@map("observation_media")
}
```

### Endpoints (`/observations`)
- `GET /observations` (TEACHER/ADMIN : par classe/élève/catégorie ; PARENT : ses enfants, `visibleToParent=true`).
- `GET /observations/:id` · `POST /observations` · `PATCH /observations/:id` · `DELETE /observations/:id`.
- `POST /observations/bulk` — `{ studentIds[]|classId, category, title, content, observedAt, mediaKeys[]? }` → crée N observations partageant un `batchId`.
- `POST /observations/media-upload-url` — `{ contentType }` → URL signée R2 (photo/vidéo).
- À la création (si `visibleToParent`), fanout notif type `OBSERVATION` au(x) parent(s).

### Web
- `(app)/observations/` : liste filtrable + création (mono ou multi-élèves via sélecteur de classe), galerie média.

### Mobile
- `parent/observations` : fil d'observations de l'enfant (lecture seule, médias).
- `manage/observations` ou intégré au détail élève : création rapide enseignant (photo depuis l'appareil → upload R2).

### Tests
- Unit : création bulk (batchId partagé), filtre visibilité parent.
- e2e : RBAC parent (ne voit que ses enfants, pas les `visibleToParent=false`), isolation tenant, upload média.

### Cas limites
- Vidéo volumineuse → limite de taille contrôlée côté API (rejet > seuil configurable) ; upload direct R2.
- Suppression observation → cascade média (et suppression best-effort des objets R2).

---

# Annexe G4 — Cantine : réservation + catalogue (P1)

**But.** Catalogue de plats/ingrédients, réservation de repas par élève/jour, historique et statistiques. Complète `canteen` existant (CanteenMenu, MealPlan). Remplace `PlatsCantine`, `Ingrediants`, `reservation(cantine)`, `HistoriqueCantine`, `statistiqueCantine`.

**Module.** étend `apps/api/src/canteen/`

### Modèles
```prisma
enum ReservationStatus { RESERVED  CANCELLED  SERVED }

model Dish {
  id          String   @id
  tenantId    String
  name        String
  ingredients String[] // simple liste (Ingrediants)
  allergens   String[]
  active      Boolean  @default(true)
  deletedAt   DateTime?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  @@index([tenantId, active])
  @@map("dishes")
}

model CanteenReservation {
  id          String   @id
  tenantId    String
  studentId   String
  date        DateTime @db.Date
  status      ReservationStatus @default(RESERVED)
  createdById String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  @@unique([studentId, date], name: "unique_reservation_per_day")
  @@index([tenantId, date, status])
  @@map("canteen_reservations")
}
```
> `CanteenMenu` (existant) reçoit une relation optionnelle vers des `Dish` (champ `dishIds String[]` simple, pour éviter une table pivot lourde — parité suffisante).

### Endpoints
- `CRUD /canteen/dishes`.
- `POST /canteen/reservations` (par élève/jour ; ou en masse `{ classId, date }` pour réserver toute une classe).
- `PATCH /canteen/reservations/:id` (CANCELLED/SERVED) · `GET /canteen/reservations` (filtres date/classe/élève).
- `GET /canteen/reservations/history` (HistoriqueCantine, paginé).
- `GET /canteen/stats` (statistiqueCantine : nb repas/jour, répartition régimes via `MealPlan`).

### Web
- `(app)/canteen/dishes/` : catalogue plats.
- `(app)/canteen/reservations/` : grille hebdo de réservation (réserver/annuler par jour), réservation de classe.
- `(app)/canteen/stats/` : repas/jour, régimes.

### Mobile
- `parent/canteen` : réserver/annuler les repas de son enfant (semaine), voir menu du jour + régime.
- `manage/canteen` (existant) enrichi : pointage « servi », stats.

### Tests
- Unit : unicité réservation/jour, réservation de classe (skip existants).
- e2e : cycle réserver→annuler→servir, parent limité à ses enfants, isolation tenant.

### Cas limites
- Double réservation même jour → upsert idempotent (pas d'erreur).
- Annulation après J → autorisée mais marquée (pas de suppression).

---

# Annexe G5 — Rapports d'activité PDF parents (P2)

**But.** Générer un PDF par activité (titre, date, photos, participants, note pédagogique), stocké R2, visible parents. Équivalent des 1634 `downloadactivitypdf` / `GetActivity` d'EducaKids.

**Module.** étend `apps/api/src/activities/`

### Modèles
```prisma
model ActivityReport {
  id          String   @id
  tenantId    String
  activityId  String
  title       String
  summary     String   @db.Text
  photoUrls   String[] // R2
  pdfUrl      String?  // PDF généré (R2)
  generatedById String
  generatedAt DateTime @default(now())
  visibleToParent Boolean @default(true)
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  @@unique([activityId], name: "unique_report_per_activity")
  @@index([tenantId, activityId])
  @@map("activity_reports")
}
```

### Endpoints
- `POST /activities/:id/report` — crée/maj le rapport (titre, résumé, photos) ; génère le PDF (`activity-report-pdf.service.ts`, pattern `@react-pdf/renderer`) → R2 ; fanout notif type `ACTIVITY_REPORT` aux parents des participants.
- `GET /activities/:id/report` — métadonnées.
- `GET /activities/:id/report/pdf` — téléchargement (PARENT limité à ses enfants participants).
- `POST /activities/:id/report/photo-upload-url`.

### Web
- Onglet « Rapport » dans le détail activité (`(app)/activities/[id]`) : éditeur (résumé, photos), bouton Générer/Régénérer PDF, aperçu.

### Mobile
- `parent/activities` : liste des activités de l'enfant avec rapport téléchargeable (PDF) + galerie photos.

### Tests
- Unit : idempotence (1 rapport/activité), liste parents-participants pour le fanout.
- e2e : génération PDF (buffer non vide), RBAC parent, isolation tenant.

### Cas limites
- Activité sans participant → PDF généré, pas de notif.
- Régénération → écrase l'ancien PDF (même key R2).

---

# Annexe G6 — Rendez-vous parents (P2)

**But.** Configuration de créneaux par staff/enseignant, prise de RDV par les parents, confirmation/rappel (notif + SMS). Remplace `appointment`, `appointmentConfig`, `appointmentType`.

**Module.** `apps/api/src/appointments/`

### Modèles
```prisma
enum AppointmentStatus { REQUESTED  CONFIRMED  CANCELLED  COMPLETED  NO_SHOW }

model AppointmentType {
  id         String   @id
  tenantId   String
  name       String   // "Réunion parent-enseignant", "Inscription"
  durationMin Int     @default(20)
  active     Boolean  @default(true)
  deletedAt  DateTime?
  tenant     Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  @@map("appointment_types")
}

model AppointmentSlot {
  id          String   @id
  tenantId    String
  staffUserId String
  startsAt    DateTime
  endsAt      DateTime
  isBooked    Boolean  @default(false)
  createdAt   DateTime @default(now())
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  appointment Appointment?
  @@index([tenantId, staffUserId, startsAt])
  @@map("appointment_slots")
}

model Appointment {
  id           String   @id
  tenantId     String
  slotId       String   @unique
  typeId       String
  parentUserId String
  studentId    String?
  status       AppointmentStatus @default(REQUESTED)
  note         String?  @db.Text
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  tenant       Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  slot         AppointmentSlot @relation(fields: [slotId], references: [id], onDelete: Cascade)
  @@index([tenantId, parentUserId])
  @@index([tenantId, status])
  @@map("appointments")
}
```

### Règles & endpoints
- `CRUD /appointments/types`.
- `POST /appointments/slots` (staff/admin : génère des créneaux, simple ou récurrents) · `GET /appointments/slots?available=true`.
- `POST /appointments` (PARENT : réserve un slot libre → `isBooked=true`, status `REQUESTED`) ; confirmation staff → `CONFIRMED` + notif/SMS (type `APPOINTMENT`).
- `PATCH /appointments/:id` (confirm/cancel/complete/no_show) ; annulation libère le slot.
- Rappel J-1 : SMS via `SmsService` (+ `SmsLog`).

### Web
- `(app)/appointments/` : agenda staff (créneaux, demandes à confirmer).

### Mobile
- `parent/appointments` : créneaux disponibles → réserver, voir statut, annuler.
- `manage/appointments` : confirmer/gérer (staff).

### Tests
- Unit : un slot = un RDV (unicité), libération sur annulation.
- e2e : parcours réservation→confirmation→rappel (mock SMS), pas de double-booking concurrent, isolation tenant.

### Cas limites
- Course condition double réservation → contrainte `slotId @unique` + transaction (le 2e échoue proprement, 409).
- Slot passé → non réservable.

---

# Annexe G7 — Passage de classe (promotion) (P2)

**But.** Promouvoir en masse les élèves d'une année scolaire vers la suivante, avec règle de sortie (prépa → diplômé/sortie). Remplace `passage`, `PassageClasseMiltiple`.

**Module.** étend `apps/api/src/classes/`

### Modèle (optionnel, traçabilité)
```prisma
model ClassPromotionLog {
  id          String   @id
  tenantId    String
  fromYear    String
  toYear      String
  mapping     Json     // { fromClassId: toClassId | "GRADUATED" }
  studentCount Int
  executedById String
  executedAt  DateTime @default(now())
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  @@index([tenantId, toYear])
  @@map("class_promotion_logs")
}
```

### Endpoints
- `POST /classes/promote/preview` — `{ fromYear, toYear, mapping }` → renvoie le plan (N élèves par classe cible, sorties) **sans écrire**.
- `POST /classes/promote/commit` — exécute en transaction : crée les classes cible manquantes, réassigne `Student.classId`/`classroom`, marque les sortants (champ `Student.status` ou `deletedAt`/flag « alumni »), journalise `ClassPromotionLog` + `AuditLog`.

### Web
- `(app)/classes/promotion/` : assistant (année source → cible, mapping classe→classe, prévisualisation, confirmation).

### Mobile
- Aucun (opération admin lourde, web-only — exception assumée à la règle « mobile partout » car saisie inadaptée au mobile).

### Tests
- Unit : génération du plan, règle de sortie prépa, idempotence (re-commit même mapping = no-op).
- e2e : promotion complète, intégrité (aucun élève orphelin), isolation tenant.

### Cas limites
- Élève déjà promu (année cible existante) → exclu du plan.
- Classe cible inexistante → créée à la volée (`unique_class_per_year`).

---

# Annexe G8 — Circulaires PDF + calendrier scolaire (P3)

**But.** Circulaires officielles téléchargeables (PDF joint) et calendrier scolaire (vacances, jours fériés, événements). Remplace `circulaire`, `telechargercirculaire`, `news`, `vacaances`.

**Module.** étend `apps/api/src/announcements/`

### Modèles
```prisma
enum CalendarEventType { VACATION  HOLIDAY  EVENT  EXAM  MEETING }

model SchoolCalendarEvent {
  id         String   @id
  tenantId   String
  title      String
  type       CalendarEventType
  startDate  DateTime @db.Date
  endDate    DateTime @db.Date
  schoolYear String
  notes      String?  @db.Text
  deletedAt  DateTime?
  createdAt  DateTime @default(now())
  tenant     Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  @@index([tenantId, schoolYear, startDate])
  @@map("school_calendar_events")
}
```
> `Announcement` (existant) reçoit `attachmentUrl String?` (PDF R2) + une valeur `CIRCULAIRE` dans `AnnouncementAudience`/un nouveau champ `kind` (`NEWS|CIRCULAIRE`). Migration backward-compat.

### Endpoints
- `Announcement` : `POST /announcements` accepte `attachmentUrl` + `kind` ; `POST /announcements/attachment-upload-url`.
- `CRUD /calendar` (`SchoolCalendarEvent`), `GET /calendar?schoolYear=`.

### Web
- `(app)/announcements/` enrichi : type circulaire + PDF joint.
- `(app)/calendar/` : vue calendrier annuel (vacances/fériés/événements).

### Mobile
- `parent/calendar` & `parent/announcements` : circulaires téléchargeables + calendrier.

### Tests
- Unit : filtrage par année, upload pièce jointe.
- e2e : circulaire avec PDF, calendrier, isolation tenant.

### Cas limites
- `endDate < startDate` → rejet validation.
- Chevauchement vacances/événements → autorisé (affichage superposé).

---

## 9. Plan d'import des données (rappel — sous-projet à part)

L'import EducaKids→Klasso (214 élèves, 14 profs, 997 paiements, 1634 PDF) est détaillé dans `docs/migration/AUDIT_KLASSO_VS_EDUCAKIDS.md §5`. Il **dépend** de :
- `externalRef` sur Student/User/Invoice/Payment (§0.1) — pré-requis schéma.
- G2 (FeeType) pour mapper proprement les libellés de frais (sinon import en `Invoice.title` libre, remappé après).
- Script `apps/api/scripts/import-educakids.ts` avec `--dry-run` obligatoire (collisions noms arabes).

Il fera l'objet de **son propre plan d'implémentation**, exécuté après le socle élèves/profs.

---

## 10. Récapitulatif d'exécution

Chaque annexe → 1 plan (`writing-plans`) → 1 PR. Ordre conseillé :
**Schéma `externalRef` → import socle → G2 → import paiements → G1 → G3 → G4 → G5 → G6 → G7 → G8.**

Checkpoints CLAUDE.md à respecter à chaque chantier : 🛑 migration Prisma (backward-compat), 🛑 toute table tenant-scoped (isolation e2e), 🛑 code facturation/paiement (G1/G2).
