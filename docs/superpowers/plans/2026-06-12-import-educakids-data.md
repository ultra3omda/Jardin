# Import des données EducaKids → Klasso : Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Importer dans un tenant Klasso les données réelles extraites d'EducaKids — **214 élèves** (10 classes jardin/prépa), **14 enseignants**, **~995 paiements** (680 espèces + 317 chèques, en-têtes retirés) — de façon **idempotente** et **rejouable**, avec un mode `--dry-run` de réconciliation avant toute écriture.

**Architecture:** Un script Node TypeScript autonome `apps/api/scripts/import-educakids.ts`, exécuté hors runtime avec un `tenantId` cible explicite. Il lit les JSON extraits (`tools/educakids-export/output/data/`), réconcilie par `externalRef`, et écrit en 4 phases (classes → enseignants → parents+élèves → paiements). Toute écriture passe par `externalRef` pour qu'un 2e run ne duplique rien. PII de mineurs → jamais committée (output déjà gitignored).

**Tech Stack:** Node + TypeScript · Prisma Client · `@paralleldrive/cuid2` · bcrypt (mot de passe parent aléatoire).

**Spec source:** `docs/migration/AUDIT_KLASSO_VS_EDUCAKIDS.md §5`.

**Dépendances :**
- **Pré-requis schéma** : `externalRef String?` sur `Student`, `User`, `Invoice`, `Payment` (Task 1).
- **G2 (frais)** optionnel : si livré, mapper `Invoice.feeTypeId` ; sinon import en `Invoice.title` libre (remappable après).

**🛑 Checkpoints :** migration Prisma (Task 1) ; code facturation (paiements, Task 6) ; exécution sur base de prod du tenant (Task 8, validation humaine du dry-run obligatoire).

---

## Données sources (rappel structure réelle)

- `students.json` (214) : `{ class_id, class_label, student_id, name, admission_number, code, birth_date, phone }`.
- `export_ExportteacherFile.json` (14) : `{ Prénom, Nom, Diplome, "Domaine de spécialisation", "Date de naissance", Email, "Numéro de téléphone", CIN }`.
- `export_ExportExcel.json` (680, **idx 0 = en-tête**) : `{ "Espece null   null"=nom, col1=Niveau, col2=Classe, col3=Montant, col4=Frais, col5=Mois, col6=Réglement, col7=Date }`.
- `export_ExportExcel2.json` (317, **idx 0 = en-tête**) : `{ col0=nom, col1=Niveau, col2=Classe, col3=Montant, col4=Frais, col5=Mois, col6=Banque, col7=N°chèque, col8=Date, col9="Chèque", col10=Date }`.

---

## File Structure
**Créés :**
- `apps/api/scripts/import-educakids.ts` — entrypoint CLI (`--tenant <id> --phase <all|classes|teachers|students|payments> --dry-run`).
- `apps/api/scripts/import/parse.ts` — lecture/normalisation des JSON (split nom, parse date `Z`, montants).
- `apps/api/scripts/import/parse.spec.ts` — unit tests des parsers purs.
- `apps/api/scripts/import/reconcile.ts` — résolution `externalRef`, dédupe parents par téléphone, matching paiement→élève.
- `apps/api/scripts/import/reconcile.spec.ts` — unit tests.
**Modifiés :**
- `apps/api/prisma/schema.prisma` — `externalRef` sur Student/User/Invoice/Payment.

---

## Task 1: Schéma — externalRef (réconciliation rejouable)

**Files:** Modify `apps/api/prisma/schema.prisma`

- [ ] **Step 1: Ajouter `externalRef`** sur `Student`, `User`, `Invoice`, `Payment`

```prisma
  externalRef String?  // réconciliation import EducaKids
```
Et un index par modèle : `@@index([tenantId, externalRef])` (Student/Invoice/Payment) ; pour `User`, `@@index([externalRef])`.
> Pas de `@unique` global (multi-tenant) : l'unicité fonctionnelle est `(tenantId, externalRef)`, gérée applicativement dans le script.

- [ ] **Step 2: 🛑 Migration**

Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name external_ref`
Expected: OK, types régénérés.

- [ ] **Step 3: Commit**

```bash
git add apps/api/prisma
git commit -m "feat(import): externalRef sur Student/User/Invoice/Payment"
```

---

## Task 2: Parsers purs (split nom, dates, montants)

**Files:** Create `apps/api/scripts/import/parse.ts` + `parse.spec.ts`

- [ ] **Step 1: Tests qui échouent**

```typescript
import { describe, it, expect } from 'vitest';
import { splitName, parseLegacyDate, parseAmount, parseClassLabel } from './parse';

describe('splitName', () => {
  it('dernier token = prénom, reste = nom', () => {
    expect(splitName('ben exemple Amira')).toEqual({ firstName: 'Amira', lastName: 'ben exemple' });
  });
  it('un seul token', () => {
    expect(splitName('Sami')).toEqual({ firstName: 'Sami', lastName: '' });
  });
});
describe('parseLegacyDate', () => {
  it('retire le suffixe Z legacy', () => {
    expect(parseLegacyDate('2026-02-11Z')).toEqual(new Date('2026-02-11'));
  });
});
describe('parseAmount', () => {
  it('parse "520.0" en nombre', () => { expect(parseAmount('520.0')).toBe(520); });
});
describe('parseClassLabel', () => {
  it('extrait niveau et nom', () => {
    expect(parseClassLabel("Jardin d'enfants -3ans: 3ans-Les poussins"))
      .toEqual({ level: "Jardin d'enfants -3ans", name: '3ans-Les poussins' });
  });
});
```

- [ ] **Step 2: Échec** → `pnpm --filter=@ecole-saas/api test scripts/import/parse`

- [ ] **Step 3: Implémenter**

```typescript
export function splitName(full: string): { firstName: string; lastName: string } {
  const tokens = full.trim().split(/\s+/);
  if (tokens.length === 1) return { firstName: tokens[0], lastName: '' };
  const firstName = tokens[tokens.length - 1];
  const lastName = tokens.slice(0, -1).join(' ');
  return { firstName, lastName };
}
export function parseLegacyDate(s: string): Date {
  return new Date(s.replace(/Z$/, ''));
}
export function parseAmount(s: string): number {
  return Math.round(parseFloat(s) * 1000) / 1000;
}
export function parseClassLabel(label: string): { level: string; name: string } {
  const [level, name] = label.split(':').map((p) => p.trim());
  return { level: level ?? label, name: name ?? label };
}
```

- [ ] **Step 4: Vert + Commit**

Run: `pnpm --filter=@ecole-saas/api test scripts/import/parse` → PASS
```bash
git add apps/api/scripts/import/parse.ts apps/api/scripts/import/parse.spec.ts
git commit -m "feat(import): parsers purs (nom, date, montant, classe)"
```

---

## Task 3: Réconciliation (dédupe parents, matching paiements)

**Files:** Create `apps/api/scripts/import/reconcile.ts` + `reconcile.spec.ts`

- [ ] **Step 1: Tests**

```typescript
import { describe, it, expect } from 'vitest';
import { dedupeParentsByPhone, matchPaymentToStudent } from './reconcile';

describe('dedupeParentsByPhone', () => {
  it('regroupe les élèves par téléphone parent', () => {
    const map = dedupeParentsByPhone([
      { student_id: '1', phone: '00000001' },
      { student_id: '2', phone: '00000001' },
      { student_id: '3', phone: '00000002' },
    ] as any);
    expect(map.get('00000001')).toEqual(['1', '2']);
    expect(map.get('00000002')).toEqual(['3']);
  });
});
describe('matchPaymentToStudent', () => {
  it('matche par nom normalisé + classe', () => {
    const students = [{ student_id: '8', name: 'Lina Exemple', class_label: "Jardin d'enfants -4ans: 4ans-Les Tulipes" }] as any;
    const sid = matchPaymentToStudent({ name: 'Lina Exemple', niveau: "Jardin d'enfants -4ans", classe: '4ans-Les Tulipes' }, students);
    expect(sid).toBe('8');
  });
  it('renvoie null si ambigu/introuvable', () => {
    expect(matchPaymentToStudent({ name: 'Inconnu', niveau: 'x', classe: 'y' }, [])).toBeNull();
  });
});
```

- [ ] **Step 2: Implémenter** — `dedupeParentsByPhone(students)` retourne `Map<phone, studentId[]>` ; `matchPaymentToStudent(payment, students)` normalise (minuscules, espaces) le nom + compare la classe, renvoie l'`student_id` ou `null` si 0 ou >1 match.

- [ ] **Step 3: Vert + Commit** → `git commit -m "feat(import): reconciliation parents + matching paiements"`

---

## Task 4: Script — phases classes + enseignants (dry-run d'abord)

**Files:** Create `apps/api/scripts/import-educakids.ts`

- [ ] **Step 1: Squelette CLI + chargement JSON + flags**

```typescript
import { PrismaClient } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';
import { readFileSync } from 'fs';
import { join } from 'path';
import { splitName, parseClassLabel, parseLegacyDate, parseAmount } from './import/parse';

const DATA = join(__dirname, '../../../tools/educakids-export/output/data');
const args = process.argv.slice(2);
const tenantId = args[args.indexOf('--tenant') + 1];
const phase = args[args.indexOf('--phase') + 1] ?? 'all';
const dryRun = args.includes('--dry-run');
if (!tenantId) { console.error('--tenant <id> required'); process.exit(1); }
const prisma = new PrismaClient();

function load(name: string): any[] { return JSON.parse(readFileSync(join(DATA, name), 'utf-8')); }
const report = { classes: 0, teachers: 0, students: 0, parents: 0, payments: 0, skipped: 0, unmatched: [] as string[] };
```

- [ ] **Step 2: Phase classes** — upsert par `unique_class_per_year` (tenantId, schoolYear, name) ; en dry-run, compter sans écrire.

```typescript
async function importClasses(students: any[]) {
  const seen = new Map<string, { level: string; name: string }>();
  for (const s of students) { const c = parseClassLabel(s.class_label); seen.set(s.class_id, c); }
  for (const [, c] of seen) {
    report.classes++;
    if (dryRun) continue;
    await prisma.class.upsert({
      where: { unique_class_per_year: { tenantId, schoolYear: '2025-2026', name: c.name } },
      create: { id: createId(), tenantId, name: c.name, level: c.level, schoolYear: '2025-2026' },
      update: {},
    });
  }
}
```

- [ ] **Step 3: Phase enseignants** — upsert par `externalRef` (CIN ou téléphone) ; rôle TEACHER, email synthétique si absent.

```typescript
async function importTeachers(teachers: any[]) {
  for (const t of teachers) {
    const ext = `ek-teacher-${t.CIN || t['Numéro de téléphone']}`;
    const exists = await prisma.user.findFirst({ where: { tenantId, externalRef: ext } });
    if (exists) { report.skipped++; continue; }
    report.teachers++;
    if (dryRun) continue;
    await prisma.user.create({
      data: {
        id: createId(), tenantId, role: 'TEACHER', externalRef: ext,
        firstName: (t['Prénom'] ?? '').trim(), lastName: (t['Nom'] ?? '').trim(),
        email: t.Email?.trim() || `teacher-${createId()}@import.klasso.tn`,
        phone: t['Numéro de téléphone'] ?? null,
        // password: hash aléatoire, compte activé via invite existant
      },
    });
  }
}
```
> Aligner les champs `User` obligatoires sur le schéma réel (password hash, emailVerified…). Vérifier `model User` avant d'exécuter.

- [ ] **Step 4: Commit** → `git commit -m "feat(import): script phases classes + enseignants (dry-run)"`

---

## Task 5: Script — phase parents + élèves

**Files:** Modify `apps/api/scripts/import-educakids.ts`

- [ ] **Step 1: Parents (dédupe par téléphone) + élèves (upsert externalRef) + relation**

```typescript
import { dedupeParentsByPhone } from './import/reconcile';
import * as bcrypt from 'bcrypt';

async function importStudents(students: any[]) {
  const byPhone = dedupeParentsByPhone(students);
  const parentByPhone = new Map<string, string>(); // phone -> parentUserId

  for (const [phone] of byPhone) {
    const ext = `ek-parent-${phone}`;
    let parent = await prisma.user.findFirst({ where: { tenantId, externalRef: ext } });
    if (!parent && !dryRun) {
      parent = await prisma.user.create({
        data: {
          id: createId(), tenantId, role: 'PARENT', externalRef: ext,
          firstName: 'Parent', lastName: phone,
          email: `parent-${phone}@import.klasso.tn`, phone,
          password: await bcrypt.hash(createId(), 12),
        },
      });
    }
    report.parents++;
    if (parent) parentByPhone.set(phone, parent.id);
  }

  for (const s of students) {
    const ext = `ek-student-${s.student_id}`;
    const exists = await prisma.student.findFirst({ where: { tenantId, externalRef: ext } });
    if (exists) { report.skipped++; continue; }
    report.students++;
    if (dryRun) continue;
    const { firstName, lastName } = splitName(s.name);
    const { name: className } = parseClassLabel(s.class_label);
    const cls = await prisma.class.findFirst({ where: { tenantId, schoolYear: '2025-2026', name: className } });
    const parentEmail = `parent-${s.phone}@import.klasso.tn`;
    const student = await prisma.student.create({
      data: {
        id: createId(), tenantId, externalRef: ext, firstName, lastName,
        dateOfBirth: new Date(s.birth_date), sex: 'UNKNOWN' as any, // sex absent extraction (cf. note)
        classroom: className, classId: cls?.id ?? null,
        parentEmail,
      },
    });
    const parentId = parentByPhone.get(s.phone);
    if (parentId) {
      await prisma.parentStudent.create({
        data: { id: createId(), tenantId, parentUserId: parentId, studentId: student.id, relationType: 'LEGAL_GUARDIAN', isPrimaryContact: true },
      });
    }
  }
}
```
> **Note `sex`** : absent de l'extraction. Deux options : (a) valeur par défaut puis complétion ultérieure ; (b) re-scraper `genre` via `searchstd` avant import (l'endpoint expose le genre par ligne). Si l'enum `Sex` n'a pas de `UNKNOWN`, ajouter une valeur ou défaut `M`/`F` à trancher — **à valider** (checkpoint).

- [ ] **Step 2: Commit** → `git commit -m "feat(import): script phase parents + eleves (dedupe, externalRef)"`

---

## Task 6: Script — phase paiements (🛑 code facturation)

**Files:** Modify `apps/api/scripts/import-educakids.ts`

- [ ] **Step 1: Paiements espèces + chèques → Invoice + Payment**

```typescript
import { matchPaymentToStudent } from './import/reconcile';

async function importPayments(students: any[], cash: any[], cheque: any[]) {
  const rows = [
    ...cash.slice(1).map((r) => ({ name: r['Espece null   null'], niveau: r.col1, classe: r.col2, amount: r.col3, frais: r.col4, mois: r.col5, method: 'cash', date: r.col7, ref: null, src: 'cash' })),
    ...cheque.slice(1).map((r) => ({ name: r.col0, niveau: r.col1, classe: r.col2, amount: r.col3, frais: r.col4, mois: r.col5, method: 'cheque', date: r.col8, ref: r.col7, src: 'cheque' })),
  ];
  let i = 0;
  for (const row of rows) {
    const sid = matchPaymentToStudent(row, students);
    if (!sid) { report.unmatched.push(`${row.name} / ${row.classe}`); continue; }
    const ext = `ek-pay-${row.src}-${i++}`;
    const exists = await prisma.invoice.findFirst({ where: { tenantId, externalRef: ext } });
    if (exists) { report.skipped++; continue; }
    report.payments++;
    if (dryRun) continue;
    const student = await prisma.student.findFirst({ where: { tenantId, externalRef: `ek-student-${sid}` } });
    if (!student) continue;
    const amount = parseAmount(row.amount);
    const invoiceId = createId();
    await prisma.invoice.create({
      data: {
        id: invoiceId, tenantId, externalRef: ext, studentId: student.id,
        title: `${row.frais} — ${row.mois}`, amount, currency: 'TND',
        status: 'PAID', dueDate: parseLegacyDate(row.date), paidAt: parseLegacyDate(row.date),
      },
    });
    await prisma.payment.create({
      data: {
        id: createId(), tenantId, externalRef: ext, invoiceId, amount,
        method: row.method, reference: row.ref ?? null, paidAt: parseLegacyDate(row.date),
      },
    });
  }
}
```
> Aligner les champs `Invoice`/`Payment` obligatoires sur le schéma réel (le `billing` existant). `matchPaymentToStudent` reçoit `{name, niveau, classe}`.

- [ ] **Step 2: Orchestration + rapport final**

```typescript
async function main() {
  const students = load('students.json');
  const teachers = load('export_ExportteacherFile.json');
  const cash = load('export_ExportExcel.json');
  const cheque = load('export_ExportExcel2.json');
  if (phase === 'all' || phase === 'classes') await importClasses(students);
  if (phase === 'all' || phase === 'teachers') await importTeachers(teachers);
  if (phase === 'all' || phase === 'students') await importStudents(students);
  if (phase === 'all' || phase === 'payments') await importPayments(students, cash, cheque);
  console.log(`\n=== ${dryRun ? 'DRY-RUN' : 'IMPORT'} REPORT ===`);
  console.log(JSON.stringify({ ...report, unmatchedCount: report.unmatched.length }, null, 2));
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
```

- [ ] **Step 3: Commit** → `git commit -m "feat(import): script phase paiements + rapport"`

---

## Task 7: Dry-run de validation (aucune écriture)

- [ ] **Step 1: Exécuter le dry-run sur un tenant de test**

```bash
pnpm --filter=@ecole-saas/api exec tsx scripts/import-educakids.ts --tenant <TENANT_ID> --dry-run
```
Expected: rapport `{ classes: 10, teachers: 14, students: 214, parents: <N>, payments: ~995, unmatchedCount: <faible> }`.

- [ ] **Step 2: 🛑 Revue humaine** — analyser `unmatched` (collisions de noms arabes translittérés). Corriger le matching ou les données sources si trop d'écarts. Itérer le dry-run jusqu'à un taux de match acceptable.

---

## Task 8: Import réel (🛑 base de prod du tenant)

- [ ] **Step 1: 🛑 Validation utilisateur explicite** avant écriture en base réelle (données de mineurs).

- [ ] **Step 2: Exécuter par phases**

```bash
pnpm --filter=@ecole-saas/api exec tsx scripts/import-educakids.ts --tenant <TENANT_ID> --phase classes
pnpm --filter=@ecole-saas/api exec tsx scripts/import-educakids.ts --tenant <TENANT_ID> --phase teachers
pnpm --filter=@ecole-saas/api exec tsx scripts/import-educakids.ts --tenant <TENANT_ID> --phase students
pnpm --filter=@ecole-saas/api exec tsx scripts/import-educakids.ts --tenant <TENANT_ID> --phase payments
```

- [ ] **Step 3: Validation post-import**

- Compteurs : 214 élèves, 14 profs, ~995 paiements (`externalRef LIKE 'ek-%'`).
- Contrôle somme des montants vs total EducaKids.
- **Test d'isolation** : se connecter sur un AUTRE tenant → ne voit aucune donnée importée.
- Spot-check : 3 élèves, leurs parents (téléphone), leurs paiements.

---

## Self-Review (effectuée)
**Couverture audit §5 :** externalRef rejouable (T1) ✓ · mapping élèves/profs/paiements (T2/T3/T5/T6) ✓ · dédupe parents par téléphone (T3/T5) ✓ · en-têtes paiement retirés (`slice(1)`, T6) ✓ · date `Z` nettoyée (T2) ✓ · dry-run obligatoire (T7) ✓ · idempotence externalRef (T4/T5/T6) ✓ · validation post-import + isolation (T8) ✓.
**Placeholders :** aucun de logique. **Points à valider explicitement** (signalés, non silencieux) : champs `User`/`Invoice` obligatoires à aligner sur le schéma réel (T4/T6 notes) ; **`sex` absent** → décision défaut vs re-scrape (T5 note, checkpoint) ; `parentEmail` synthétique déterministe (T5).
**Types cohérents :** `splitName`, `parseLegacyDate`, `parseAmount`, `parseClassLabel`, `matchPaymentToStudent`, `dedupeParentsByPhone` — signatures cohérentes T2→T6. ✓
**Sécurité :** PII de mineurs → exécution ciblée tenant, jamais committée (output gitignored) ; mot de passe parent = hash bcrypt(12) aléatoire, activation via invite existant.
```
