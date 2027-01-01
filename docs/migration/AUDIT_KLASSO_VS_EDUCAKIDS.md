# Audit comparatif Klasso ⇄ EducaKids — Jardin d'enfants

> Généré le 2026-06-12. Portée : back-office **admin.educakids.tn** (Java/Tomcat 7, éditeur « Educanet ») vs **Klasso** (Next.js/NestJS/Prisma).
> Sources : crawl exhaustif EducaKids (3423 pages, 143 modules) + audit codebase Klasso (35 modules NestJS, 52 modèles Prisma).
> Données réelles extraites : **214 élèves** (10 classes jardin/prépa), **997 paiements**, **14 enseignants**, **1634 PDF d'activités**.

---

## 1. Synthèse exécutive

Klasso est **fonctionnellement plus large et plus moderne** qu'EducaKids sur le cœur pédagogique (journal quotidien structuré, évaluations, bulletins PDF, santé, messagerie temps réel, app mobile parents). EducaKids, lui, est un système **legacy centré finance/caisse** très profond, avec quelques briques jardin d'enfants qu'il faut rapatrier.

**Verdict** : ~80 % des fonctionnalités EducaKids sont déjà couvertes (souvent mieux) par Klasso. Les **manques réels** se concentrent sur 8 chantiers, dont 4 prioritaires pour le métier jardin d'enfants tunisien.

### Manques classés par priorité

| # | Chantier | Priorité | Effort | Pourquoi |
|---|---|---|---|---|
| G1 | **Caisse & dépenses** (caisse journalière, clôture, dépenses, fournisseurs, bordereaux) | 🔴 P0 | L (5-8j) | Cœur du quotidien EducaKids ; Klasso facture mais ne tient pas de caisse |
| G2 | **Catalogue de frais & affectation** (frais scolarité/divers/optionnels, échéanciers, avances, impayés) | 🔴 P0 | M (4-6j) | Klasso a Invoice mais pas de référentiel de frais réutilisable |
| G3 | **Observations structurées + multi-élèves + vidéo** | 🟠 P1 | M (3-5j) | EducaKids a un module dédié ; Klasso n'a que du texte libre dans le journal |
| G4 | **Réservation cantine + catalogue plats/ingrédients** | 🟠 P1 | M (3-4j) | Klasso a menus + régimes mais pas de réservation/historique/stats |
| G5 | **Rapports d'activité PDF partagés aux parents** (cahier d'activités) | 🟡 P2 | S (2-3j) | EducaKids génère 1634 PDF ; Klasso a les activités mais pas l'export PDF parent |
| G6 | **Rendez-vous parents** (prise de RDV, types, créneaux) | 🟡 P2 | M (3-4j) | Absent de Klasso |
| G7 | **Passage de classe en fin d'année** (promotion en masse) | 🟡 P2 | S (1-2j) | Absent ; nécessaire à chaque rentrée |
| G8 | **Circulaires PDF + calendrier vacances** | 🟢 P3 | S (1-2j) | Klasso a Announcements mais pas de circulaire téléchargeable ni calendrier scolaire |

---

## 2. Cartographie fonctionnelle EducaKids (143 modules → 11 domaines)

| Domaine | Modules EducaKids représentatifs |
|---|---|
| **Élèves & scolarité** | `student`, `ajoutstudent`, `studentGlobalUpdate`, `studentbloque`, `ImportStudent(1)`, `recherche-avancee`, `passage`, `PassageClasseMiltiple`, `class`, `niveau`, `salle`, `specialite`, `schoolaryear`, `session`, `vacaances` |
| **Enseignants & RH** | `teachers`, `ajoutteacher`, `Importteacher`, `suiviPaie`, `SmsProf` |
| **Matières & pédagogie** | `matiere`, `ajoutmatiere`, `addsousmatiere`, `Moduleped`, `modulesprep`, `specialite` |
| **Évaluations & carnets (prépa)** | `noteprep`, `noteallprep`, `carnetallprep`, `certificatprep`, `examensCarnetprep`, `generationprep`, `getetatnourmaaref` |
| **Emploi du temps** | `emploiClasse`, `emploiwithfiles`, `emploiwithfilesTeacher` |
| **Activités & observations** | `GetActivity` (1634), `allactivity`, `activitymultiple`, `activitexterne`, `downloadactivitypdf`, `Events`, `CategoryEvent`, `ajoutevent`, `ListObservations`, `ObservationToManyStudent`, `observationMultiple`, `observationMultiplevideo` |
| **Crèche / jardin** | `creche`, `ModifCreche`, `jarduin`, `ModifJenf`, `modifC` |
| **Cantine** | `PlatsCantine`, `Ingrediants`, `menu`, `reservation`, `reservationcantine`, `studentcantine`, `HistoriqueCantine`, `statistiqueCantine` |
| **Transport** | `ramassage`, `configRamassageTeacherDef`, `configRamassageTeacherTemp` |
| **Discipline & assiduité** | `disciplineGen`, `punitions`, `AssiduiteSansSeance`, `nbrstudentretard(Free)` |
| **Finance (le plus profond)** | `payment`, `indexPaiement`, `Paiementwithtel`, `Avancepaiement`, `archivepaiement`, `HistoriquePaiement`, `recherche-nonpaye(total)`, `ConfigurationPaiement`, `frais-standard/divers/optionnel`, `affecte-frais`, `detail(s)Affectation(au)Frais(BB)`, `confirmRubrique`, `caissefinal`, `ChargeCaisse`, `Historique_Fermeture`, `depense(1/noir)`, `fournisseur`, `Bordereaux`, `livrer(1)`, `livrerBordereList(1)`, `DownloadAllRecuHistoPay` |
| **Communication** | `HistoSMS`, `SMSstandard`, `SmsProf`, `circulaire`, `telechargercirculaire`, `updcircular`, `news` |
| **Autres** | `appointment(Config/Type)`, `ajoutConcourskids`, `listconcours`, `StatistiqueEleve*`, `Configuration` |

---

## 3. Matrice de comparaison (domaine par domaine)

Légende : ✅ couvert (souvent mieux) · 🟡 partiel · ❌ manquant

| Domaine | EducaKids | Klasso | Verdict | Gap |
|---|---|---|---|---|
| Élèves (CRUD, photo, import) | ✅ | ✅ `students` (+ import CSV/Excel, photo R2) | ✅ Klasso ≥ | — |
| Classes / niveaux / salles | ✅ | ✅ `classes` (Class, ClassTeacher, TimeSlot) | ✅ | salle physique non modélisée (mineur) |
| **Passage de classe (promotion)** | ✅ `passage` | ❌ | ❌ | **G7** |
| Année scolaire / sessions | ✅ `schoolaryear` | 🟡 champ `schoolYear` + `GradePeriod` | 🟡 | calendrier/vacances → **G8** |
| Enseignants | ✅ | ✅ `users` (rôle TEACHER) + import | ✅ | — |
| Matières & sous-matières | ✅ `addsousmatiere` | 🟡 `subjects` (pas de hiérarchie) | 🟡 | sous-matières (mineur) |
| Emploi du temps | ✅ | ✅ `TimeSlot` + grille hebdo | ✅ | — |
| Évaluations / notes | ✅ `noteprep` | ✅ `evaluations` (Evaluation, Grade, GradePeriod) | ✅ Klasso ≥ | — |
| Carnets / bulletins | ✅ `carnetallprep`, `certificatprep` | ✅ `bulletins` (PDF @react-pdf) | ✅ | certificats spécifiques prépa (mineur) |
| **Journal quotidien** | 🟡 implicite | ✅ `journal` (DailyLogEntry: repas, sieste, humeur, photo) | ✅ **Klasso >** | — |
| **Activités / ateliers** | ✅ `GetActivity` | ✅ `activities` (Activity, Participation) | 🟡 | **G5** (PDF parent) |
| **Observations** | ✅ module dédié + vidéo | 🟡 texte libre dans journal | 🟡 | **G3** |
| Santé / infirmerie / vaccins | 🟡 | ✅ `student-health` (HealthRecord, InfirmaryVisit, Vaccination) | ✅ **Klasso >** | — |
| **Cantine** | ✅ réservation + plats + ingrédients + stats | 🟡 `canteen` (CanteenMenu, MealPlan) | 🟡 | **G4** |
| Transport | ✅ `ramassage` | ✅ `transport` (BusRoute, BusStop, Assignment) | ✅ Klasso ≥ | — |
| Discipline | ✅ `punitions` | ✅ `discipline` (DisciplineIncident) | ✅ | — |
| Assiduité / retards | ✅ `nbrstudentretard` | 🟡 `attendance` (statut, pas de frais retard) | 🟡 | facturation retard (mineur, lié G2) |
| **Facturation** | ✅ | ✅ `billing` (Invoice, InvoiceItem, Payment) | 🟡 | **G2** (référentiel frais) |
| **Caisse / dépenses / fournisseurs** | ✅ très profond | ❌ | ❌ | **G1** |
| Paie / RH | ✅ `suiviPaie` | 🟡 `hr` (contrats, congés, fiches saisies à la main) | 🟡 cotisations et impôt à venir | paie conforme, en cours |
| **SMS** | ✅ `SMSstandard` | 🟡 Orange SMS câblé côté notifs, pas de module historique/envoi en masse UI | 🟡 | historique + envoi groupé (mineur) |
| Annonces / circulaires | ✅ `circulaire` (PDF) | 🟡 `announcements` (pas de PDF) | 🟡 | **G8** |
| Messagerie 1:1 | ❌ | ✅ `messaging` (Socket.IO) | ✅ **Klasso >** | — |
| App mobile parents | ❌ | ✅ Expo (parent/enseignant/admin) | ✅ **Klasso >** | — |
| **Rendez-vous parents** | ✅ `appointment` | ❌ | ❌ | **G6** |
| Concours kids | ✅ `listconcours` | ❌ | ❌ (YAGNI) | non prioritaire |
| Statistiques | ✅ par sexe/classe/année | 🟡 dashboard analytics | 🟡 | stats démographiques (mineur) |

---

## 4. Plan d'implémentation des fonctionnalités manquantes

> Chaque chantier = 1 vague Klasso (spec → plan → TDD → PR). Respecter : table tenant-scoped ⇒ ajout à `TENANT_SCOPED_MODELS` + test d'isolation e2e obligatoire (R10).

### G1 — Caisse, dépenses, fournisseurs (🔴 P0, ~5-8j)

**Nouveau module** `apps/api/src/cash-register/`

Modèles Prisma à ajouter :
```prisma
model CashRegisterSession {           // caisse journalière
  id String @id
  tenantId String
  openedById String
  openedAt DateTime @default(now())
  openingFloat Decimal @db.Decimal(10,2)
  closedAt DateTime?
  closingAmount Decimal? @db.Decimal(10,2)
  expectedAmount Decimal? @db.Decimal(10,2)   // calculé : floor + encaissements - dépenses
  variance Decimal? @db.Decimal(10,2)
  status CashSessionStatus @default(OPEN)       // OPEN | CLOSED
  notes String? @db.Text
  // relations tenant, entries
}
model CashMovement {                   // encaissement/décaissement rattaché à la session
  id String @id
  tenantId String
  sessionId String
  kind CashMovementKind                 // INCOME | EXPENSE
  amount Decimal @db.Decimal(10,2)
  label String
  paymentId String?                     // si lié à un Payment existant
  expenseId String?
  createdAt DateTime @default(now())
}
model Expense {                         // dépense
  id String @id
  tenantId String
  supplierId String?
  category String                       // ex. fournitures, salaires, loyer
  amount Decimal @db.Decimal(10,2)
  paidAt DateTime
  method String                         // espèce, chèque, virement
  reference String?
  notes String? @db.Text
  deletedAt DateTime?
}
model Supplier {                        // fournisseur
  id String @id
  tenantId String
  name String
  phone String?
  email String?
  taxId String?                         // matricule fiscal
  notes String? @db.Text
  deletedAt DateTime?
}
```
Endpoints clés : `POST /cash-register/open`, `POST /cash-register/:id/close` (calcule écart), `GET /cash-register/closures` (Historique_Fermeture), `CRUD /expenses`, `CRUD /suppliers`, `GET /cash-register/:id/movements`.
UI : page « Caisse » (ouverture/clôture du jour, ruban des mouvements, écart), page Dépenses, page Fournisseurs.
Tests : isolation e2e `cash-register.e2e-spec.ts` + calcul d'écart de clôture (unit).

### G2 — Catalogue de frais & affectation (🔴 P0, ~4-6j)

**Étend `billing`**. Modèles :
```prisma
model FeeType {                         // frais-standard / divers / optionnel
  id String @id
  tenantId String
  name String                           // "FRAIS SCOLARITE", "CANTINE", "TRANSPORT"
  category FeeCategory                  // STANDARD | DIVERS | OPTIONNEL
  defaultAmount Decimal @db.Decimal(10,2)
  recurrence FeeRecurrence              // ONCE | MONTHLY | YEARLY
  level String?                         // applicable à un niveau (3ans/4ans/prépa)
  active Boolean @default(true)
}
model FeeAssignment {                   // affecte-frais : frais dû par un élève
  id String @id
  tenantId String
  studentId String
  feeTypeId String
  amount Decimal @db.Decimal(10,2)      // peut surcharger defaultAmount
  schoolYear String
  installments Int @default(1)          // échéancier (mensualités)
  advanceAmount Decimal @default(0) @db.Decimal(10,2)  // Avancepaiement
  status FeeAssignmentStatus            // DUE | PARTIAL | PAID
}
```
Endpoints : `CRUD /billing/fee-types`, `POST /billing/fee-assignments` (en masse par classe/niveau), `GET /billing/unpaid` (recherche-nonpaye : impayés par classe/élève/mois), génération auto d'`Invoice` depuis `FeeAssignment`.
UI : « Référentiel des frais », « Affecter les frais » (multi-sélection classe→élèves), tableau de bord impayés.

### G3 — Observations structurées (🟠 P1, ~3-5j)

**Nouveau module** `apps/api/src/observations/` (distinct du journal).
```prisma
model Observation {
  id String @id
  tenantId String
  studentId String
  authorId String
  category ObservationCategory          // LANGAGE | MOTRICITE | SOCIAL | AUTONOMIE | COGNITIF | AUTRE
  title String
  content String @db.Text
  mediaUrls String[]                    // photos/vidéos R2 (observationMultiplevideo)
  observedAt DateTime
  visibleToParent Boolean @default(true)
  deletedAt DateTime?
}
```
Endpoints : `CRUD /observations`, `POST /observations/bulk` (ObservationToManyStudent : même observation pour N élèves d'une classe), upload média signé R2. Vue parent (lecture seule, ses enfants).
Tests : isolation e2e + bulk sur classe.

### G4 — Réservation cantine + catalogue (🟠 P1, ~3-4j)

**Étend `canteen`**.
```prisma
model Dish {                            // PlatsCantine
  id String @id
  tenantId String
  name String
  ingredients String[]                  // Ingrediants (simple) ou relation si besoin
  allergens String[]
  active Boolean @default(true)
}
model CanteenReservation {              // reservationcantine
  id String @id
  tenantId String
  studentId String
  date DateTime @db.Date
  status ReservationStatus              // RESERVED | CANCELLED | SERVED
  createdById String
  @@unique([studentId, date])
}
```
Endpoints : `CRUD /canteen/dishes`, `POST /canteen/reservations` (par jour/élève/classe), `GET /canteen/reservations/history` (HistoriqueCantine), `GET /canteen/stats` (statistiqueCantine : nb repas/jour, régimes). UI : réservation hebdo, stats.

### G5 — Rapports d'activité PDF parents (🟡 P2, ~2-3j)

**Étend `activities`** : génère un PDF par activité (titre, date, photos, participants, note) → R2, visible parent. Réutilise le moteur `@react-pdf` des bulletins. Endpoint `POST /activities/:id/report` + `GET /activities/:id/report/pdf`. C'est l'équivalent direct des 1634 `downloadactivitypdf` d'EducaKids.

### G6 — Rendez-vous parents (🟡 P2, ~3-4j)

**Nouveau module** `appointments/`.
```prisma
model AppointmentType { id; tenantId; name; durationMin; }          // appointmentType
model AppointmentSlot { id; tenantId; staffUserId; startsAt; endsAt; isBooked; }  // créneaux
model Appointment { id; tenantId; slotId; parentUserId; studentId; typeId; status; note; }
```
Endpoints : config créneaux (admin/enseignant), prise de RDV (parent), statut (CONFIRMED/CANCELLED). Notification + (option) SMS.

### G7 — Passage de classe (🟡 P2, ~1-2j)

**Étend `classes`** : `POST /classes/promote` → pour un `schoolYear` source, crée les classes cible et réassigne les élèves (avec règle « prépa → sortie/diplômé »). Idempotent, transactionnel, journalisé (AuditLog). Prévisualisation avant commit.

### G8 — Circulaires PDF + calendrier scolaire (🟢 P3, ~1-2j)

**Étend `announcements`** : champ `attachmentUrl` (PDF R2) + type CIRCULAIRE. Nouveau petit modèle `SchoolCalendarEvent` (vacances/jours fériés/événements) avec `CRUD /calendar`. Vue calendrier web + mobile.

> **Mineurs non chiffrés** (à traiter au fil de l'eau) : sous-matières, salles physiques, certificats prépa, stats démographiques par sexe/année, historique SMS + envoi groupé UI, frais de retard.

---

## 5. Plan d'importation des données EducaKids → Klasso

### 5.1 Données disponibles (déjà extraites, `tools/educakids-export/output/`)

| Jeu | Lignes | Fichier | Cible Klasso |
|---|---:|---|---|
| Élèves | 214 | `data/students.json` | `Student` (+ `ParentStudent`, `User` rôle PARENT) |
| Enseignants | 14 | `data/export_ExportteacherFile.json` | `User` (rôle TEACHER) |
| Paiements espèces | 680* | `data/export_ExportExcel.json` | `Invoice` + `Payment` (method=cash) |
| Paiements chèques | 317* | `data/export_ExportExcel2.json` | `Invoice` + `Payment` (method=cheque) |
| PDF activités | 1634 | `files/exports/activities/` | R2 + `Activity`/rapport (post-G5) |

\* La 1re ligne de chaque export paiement est un **en-tête** (à ignorer : `idx 0`).

### 5.2 Mapping des champs

**Élèves** (`students.json` → `Student`) :
| Source | Cible | Transformation |
|---|---|---|
| `name` « ben exemple Amira » | `firstName` / `lastName` | heuristique : dernier token = prénom, reste = nom (à valider manuellement — ordre arabe variable) |
| `birth_date` `2022-01-01` | `dateOfBirth` | `@db.Date` direct |
| `class_label` | `Class.name` + `Class.level` | parser : `level` ∈ {3ans, 4ans, prépa}, `name` = libellé après `:` |
| `phone` `00000001` | → `User(PARENT).phone` | crée/retrouve le parent par téléphone |
| `admission_number` / `code` | `medicalNotes`? non → champ meta/externalId | **recommandé : ajouter `externalRef String?` sur Student** pour idempotence |
| `student_id` (1234) | `externalRef` | clé de réconciliation EducaKids |
| — | `sex` | **absent de l'extraction** → défaut `UNKNOWN` ou re-scraper `genre` (searchstd renvoie le genre par ligne) |
| — | `parentEmail` | inconnu → email synthétique `parent-<phone>@import.klasso.tn` |

**Parents** : 1 parent créé par `phone` distinct (dédupe), relation `ParentStudent(relationType=LEGAL_GUARDIAN, isPrimaryContact=true)`. Mot de passe aléatoire + invite (le compte sera activé via invite-only existant).

**Enseignants** (`export_ExportteacherFile.json` → `User` TEACHER) :
`Prénom`→firstName, `Nom`→lastName, `Numéro de téléphone`→phone, `Email`→email (souvent vide → synthétique), `Domaine de spécialisation`→meta. CIN/diplôme → champs optionnels ou ignorés.

**Paiements** (`export_ExportExcel.json` idx≥1 → `Invoice`+`Payment`) :
| Source (col) | Cible |
|---|---|
| `Espece null null` (= nom élève) | réconcilier `Student` par nom+classe → `Invoice.studentId` |
| `col1` Niveau + `col2` Classe | contrôle de cohérence avec l'élève |
| `col3` Montant `520.0` | `Invoice.amount` & `Payment.amount` |
| `col4` Frais `FRAIS SCOLARITE` | `Invoice.title` (+ map vers `FeeType` post-G2) |
| `col5` Mois `February` | période / `dueDate` |
| `col6` Réglement `Espèce`/banque | `Payment.method` |
| `col7` Date `2026-02-11Z` | `Payment.paidAt` (strip `Z` suffixe legacy) |
| (chèques) `col7` n° `171`, `col9` banque | `Payment.reference` |

### 5.3 Stratégie d'exécution (idempotente, tenant-scopé)

1. **Pré-requis schéma** : ajouter `externalRef String? @unique` sur `Student` et `User` (migration backward-compat, nullable) pour réconciliation rejouable. 🛑 *Checkpoint migration Prisma — validation requise.*
2. **Script d'import** dédié `apps/api/scripts/import-educakids.ts` (hors runtime, exécuté avec un `tenantId` cible explicite) :
   - Phase 1 : classes (upsert par `unique_class_per_year`).
   - Phase 2 : enseignants (upsert par `externalRef`/phone) + affectation classes.
   - Phase 3 : parents (upsert par phone) + élèves (upsert par `externalRef`) + relations.
   - Phase 4 : factures + paiements (skip si `externalRef` paiement déjà importé).
3. **Mode `--dry-run`** : produit un rapport de réconciliation (matchs, ambiguïtés de nom, doublons téléphone) **sans écrire**. Revue humaine obligatoire avant le run réel (noms arabes translittérés = risque de collision).
4. **Idempotence** : tout passage par `externalRef`. Un 2e run ne duplique rien.
5. **Sécurité/RGPD** : données réelles de **mineurs** → import direct en base de prod du tenant uniquement, jamais committé (output déjà gitignored). Logs sans PII (redaction Pino).
6. **Validation post-import** : compteurs attendus (214 élèves, 14 profs, ~995 paiements après retrait des en-têtes), test d'isolation (aucune fuite cross-tenant), contrôle somme des montants vs total EducaKids.

### 5.4 Points durs connus de l'import

- **Découpage nom/prénom** sur noms arabes translittérés (ordre non garanti) → colonne `fullName` conservée + correction manuelle ciblée via le dry-run.
- **`sex` absent** → relancer `searchstd` (qui expose `genre` par ligne) avant import, ou défaut + complétion ultérieure.
- **`parentEmail` requis** sur `Student` (NOT NULL) → email synthétique déterministe, à remplacer quand le vrai email est connu.
- **Frais sans référentiel** tant que G2 n'est pas livré → import en `Invoice.title` libre, remappé vers `FeeType` après G2.
- **Encodage chèques** (`Chè±µe`, banque `BIAT`) → nettoyage UTF-8 à l'import.

---

## 6. Recommandation de séquencement

1. **Import « socle » d'abord** (élèves + profs + classes) — déblocable immédiatement, ne dépend d'aucun chantier. Ajouter `externalRef`, écrire le script + dry-run.
2. **G2 (frais) puis import paiements** — les paiements ont plus de valeur une fois le référentiel de frais en place.
3. **G1 (caisse)** — chantier P0 le plus lourd, parallélisable avec l'import.
4. **G3/G4** (observations, cantine) — valeur métier jardin d'enfants.
5. **G5→G8** au fil de l'eau.

> Note : le Conseil LLM (`/council`) a été tenté mais les 3 CLIs (Claude/Codex/Gemini) ont dépassé le timeout 120s en mode stateless sans accès au codebase. Cet audit a donc été produit en analyse directe (codebase + données extraites), ce qui est plus fiable pour une question nécessitant la lecture du code réel.
