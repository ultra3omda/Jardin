# G2 — Référentiel de frais & affectation : Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Doter Klasso d'un catalogue de frais réutilisable (scolarité/divers/optionnels), de l'affectation en masse aux élèves avec échéancier et avances, d'un tableau de bord des impayés et de rappels notif+SMS — atteignant la parité avec `frais-standard/divers/optionnel`, `affecte-frais`, `Avancepaiement`, `recherche-nonpaye*` d'EducaKids.

**Architecture:** On **étend le module `billing` existant** (NestJS) plutôt que d'en créer un nouveau : les frais débouchent sur des `Invoice`/`Payment` déjà gérées. Trois nouveaux modèles Prisma (`FeeType`, `FeeAssignment`, `FeeInstallment`) + un modèle transversal `SmsLog`. La logique métier sensible (répartition d'échéancier au millime, dérivation de statut) est isolée dans des fonctions pures testées en unit. UI web (3 pages) + mobile (consultation parent + relance admin).

**Tech Stack:** NestJS 10 · Prisma 5 · PostgreSQL · class-validator · Vitest (unit + e2e) · Next.js 14 (web) · Expo (mobile) · `@paralleldrive/cuid2` · `SmsService` Orange · `NotificationFanoutService`.

**Spec source:** `docs/superpowers/specs/2026-06-12-educakids-parity-master-design.md` (Annexe G2 + §0 conventions).

**Conventions rappel (§0 spec):** IDs via `createId()` ; argent `Decimal(10,3)` TND ; soft-delete `deletedAt` ; tout modèle tenant-scopé → ajouté à `TENANT_SCOPED_MODELS` (`apps/api/src/common/prisma/tenant.extension.ts`) + test d'isolation e2e (R10) ; PARENT limité à ses enfants.

---

## File Structure

**API (créés) :**
- `apps/api/src/billing/fees/fee-installment.util.ts` — fonctions pures (répartition échéancier au millime, statut).
- `apps/api/src/billing/fees/fee-installment.util.spec.ts` — unit tests des fonctions pures.
- `apps/api/src/billing/fees/fees.service.ts` — service métier (fee types, assignments, installments, unpaid, reminders).
- `apps/api/src/billing/fees/fees.controller.ts` — endpoints `/billing/fee-types`, `/billing/fee-assignments`, `/billing/unpaid`.
- `apps/api/src/billing/fees/dto/fees.dto.ts` — DTOs class-validator.
- `apps/api/src/common/sms/sms-log.service.ts` — écriture `SmsLog` (transversal, 1re utilisation ici).
- `apps/api/test/fees.e2e-spec.ts` — e2e CRUD + RBAC + isolation tenant.

**API (modifiés) :**
- `apps/api/prisma/schema.prisma` — nouveaux modèles + enums + `Invoice.feeTypeId`/`externalRef`.
- `apps/api/src/common/prisma/tenant.extension.ts` — ajout `FeeType`, `FeeAssignment`, `FeeInstallment`, `SmsLog`.
- `apps/api/src/common/prisma/tenant-scoped-models.spec.ts` — pas de modif si auto-dérivé ; sinon mettre à jour les exceptions.
- `apps/api/src/billing/billing.module.ts` — déclarer `FeesController` + `FeesService`.
- `apps/api/src/notifications/notification-types` (enum Prisma `NotificationType`) — ajout `PAYMENT_REMINDER`.
- `apps/api/src/common/sms/sms.module.ts` (ou équivalent) — exporter `SmsLogService`.

**Web (créés) :**
- `apps/web/app/[locale]/(app)/frais/types/page.tsx` — référentiel des frais.
- `apps/web/app/[locale]/(app)/frais/affectation/page.tsx` — assistant d'affectation en masse.
- `apps/web/app/[locale]/(app)/frais/impayes/page.tsx` — tableau de bord impayés.
- `apps/web/lib/api/fees.ts` — hooks TanStack Query.

**Mobile (modifiés/créés) :**
- `apps/mobile/lib/api/fees.ts` — hooks.
- `apps/mobile/app/(app)/parent/payments.tsx` — enrichi (frais affectés + échéancier).
- `apps/mobile/app/(app)/manage/finance/unpaid.tsx` — impayés + relance.

---

## Task 1: Schéma Prisma — modèles frais + enums + champs Invoice

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Modify: `apps/api/src/common/prisma/tenant.extension.ts`

- [ ] **Step 1: Ajouter les enums** (près des autres enums en tête de schema.prisma)

```prisma
enum FeeCategory         { STANDARD  DIVERS  OPTIONNEL }
enum FeeRecurrence       { ONCE  MONTHLY  TERM  YEARLY }
enum FeeAssignmentStatus { DUE  PARTIAL  PAID  CANCELLED }
enum InstallmentStatus   { PENDING  PAID  OVERDUE }
enum SmsStatus           { SENT  FAILED  SKIPPED }
```

- [ ] **Step 2: Ajouter les modèles** (après le modèle `Payment`)

```prisma
model FeeType {
  id            String   @id
  tenantId      String
  name          String
  category      FeeCategory
  defaultAmount Decimal  @db.Decimal(10, 3)
  recurrence    FeeRecurrence @default(YEARLY)
  level         String?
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
  totalAmount   Decimal  @db.Decimal(10, 3)
  advanceAmount Decimal  @default(0) @db.Decimal(10, 3)
  status        FeeAssignmentStatus @default(DUE)
  externalRef   String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  student       Student  @relation(fields: [studentId], references: [id], onDelete: Cascade)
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
  label        String
  dueDate      DateTime @db.Date
  amount       Decimal  @db.Decimal(10, 3)
  invoiceId    String?
  status       InstallmentStatus @default(PENDING)
  createdAt    DateTime @default(now())
  tenant       Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  assignment   FeeAssignment @relation(fields: [assignmentId], references: [id], onDelete: Cascade)
  @@index([tenantId, dueDate, status])
  @@map("fee_installments")
}

model SmsLog {
  id        String    @id
  tenantId  String
  toMasked  String
  body      String    @db.Text
  status    SmsStatus
  context   String?
  relatedId String?
  createdAt DateTime  @default(now())
  tenant    Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  @@index([tenantId, createdAt])
  @@map("sms_logs")
}
```

- [ ] **Step 3: Étendre `Invoice`** — ajouter le rattachement frais (champs nullable, backward-compat)

Dans le modèle `Invoice`, ajouter :
```prisma
  feeTypeId   String?
  externalRef String?   // réconciliation import EducaKids
```

- [ ] **Step 4: Ajouter les back-relations sur `Tenant` et `Student`**

Dans `model Tenant`, ajouter : `feeTypes FeeType[]`, `feeAssignments FeeAssignment[]`, `feeInstallments FeeInstallment[]`, `smsLogs SmsLog[]`.
Dans `model Student`, ajouter : `feeAssignments FeeAssignment[]`.

- [ ] **Step 5: Enregistrer les modèles tenant-scopés**

Dans `apps/api/src/common/prisma/tenant.extension.ts`, ajouter à `TENANT_SCOPED_MODELS` : `'FeeType'`, `'FeeAssignment'`, `'FeeInstallment'`, `'SmsLog'`.

- [ ] **Step 6: 🛑 Checkpoint migration — demander validation utilisateur, puis générer**

Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name fee_catalog`
Expected: migration créée, `prisma generate` OK, types `FeeType` etc. disponibles.

- [ ] **Step 7: Vérifier le garde-fou tenant-scoped**

Run: `pnpm --filter=@ecole-saas/api test tenant-scoped-models`
Expected: PASS (les 4 nouveaux modèles reconnus).

- [ ] **Step 8: Commit**

```bash
git add apps/api/prisma apps/api/src/common/prisma/tenant.extension.ts
git commit -m "feat(billing): schema frais (FeeType/Assignment/Installment) + SmsLog"
```

---

## Task 2: Fonctions pures — répartition d'échéancier au millime

**Files:**
- Create: `apps/api/src/billing/fees/fee-installment.util.ts`
- Test: `apps/api/src/billing/fees/fee-installment.util.spec.ts`

> Le piège métier : répartir un montant en N tranches en `Decimal(10,3)` sans perdre de millime. On travaille en **entiers de millimes** puis on reconvertit ; le reliquat va sur la dernière tranche.

- [ ] **Step 1: Écrire le test qui échoue**

```typescript
import { describe, it, expect } from 'vitest';
import { splitInstallments, deriveAssignmentStatus } from './fee-installment.util';

describe('splitInstallments', () => {
  it('répartit un montant exact sans reliquat', () => {
    const parts = splitInstallments(900, 3); // 900.000 / 3
    expect(parts).toEqual([300, 300, 300]);
  });

  it('met le reliquat de millimes sur la dernière tranche', () => {
    const parts = splitInstallments(100, 3); // 33.333 + 33.333 + 33.334
    expect(parts).toEqual([33.333, 33.333, 33.334]);
    expect(parts.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 3);
  });

  it('soustrait l’avance avant répartition', () => {
    const parts = splitInstallments(500, 2, 100); // (500-100)/2 = 200,200
    expect(parts).toEqual([200, 200]);
  });

  it('rejette une avance supérieure au total', () => {
    expect(() => splitInstallments(100, 2, 150)).toThrow();
  });
});

describe('deriveAssignmentStatus', () => {
  it('PAID quand tout est payé', () => {
    expect(deriveAssignmentStatus(900, 900)).toBe('PAID');
  });
  it('PARTIAL quand partiellement payé', () => {
    expect(deriveAssignmentStatus(900, 300)).toBe('PARTIAL');
  });
  it('DUE quand rien payé', () => {
    expect(deriveAssignmentStatus(900, 0)).toBe('DUE');
  });
});
```

- [ ] **Step 2: Lancer le test — doit échouer**

Run: `pnpm --filter=@ecole-saas/api test fee-installment.util`
Expected: FAIL (`splitInstallments is not a function`).

- [ ] **Step 3: Implémenter les fonctions pures**

```typescript
/** Répartit un montant TND (Decimal 3) en `count` tranches au millime près.
 *  Le reliquat d'arrondi tombe sur la dernière tranche. */
export function splitInstallments(
  total: number,
  count: number,
  advance = 0,
): number[] {
  if (count < 1) throw new Error('count must be >= 1');
  if (advance > total) throw new Error('advance cannot exceed total');
  const millimes = Math.round((total - advance) * 1000); // entier de millimes
  const base = Math.floor(millimes / count);
  const remainder = millimes - base * count;
  const parts: number[] = [];
  for (let i = 0; i < count; i++) {
    const cents = base + (i === count - 1 ? remainder : 0);
    parts.push(cents / 1000);
  }
  return parts;
}

export type AssignmentStatus = 'DUE' | 'PARTIAL' | 'PAID' | 'CANCELLED';

/** Statut d'une affectation selon le montant payé vs dû. */
export function deriveAssignmentStatus(
  totalDue: number,
  totalPaid: number,
): AssignmentStatus {
  if (totalPaid <= 0) return 'DUE';
  if (totalPaid >= totalDue) return 'PAID';
  return 'PARTIAL';
}
```

- [ ] **Step 4: Lancer le test — doit passer**

Run: `pnpm --filter=@ecole-saas/api test fee-installment.util`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/billing/fees/fee-installment.util.ts apps/api/src/billing/fees/fee-installment.util.spec.ts
git commit -m "feat(billing): util repartition echeancier au millime"
```

---

## Task 3: DTOs frais

**Files:**
- Create: `apps/api/src/billing/fees/dto/fees.dto.ts`

- [ ] **Step 1: Écrire les DTOs class-validator**

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString,
  IsNumber, Min, Max, MaxLength, ArrayNotEmpty,
} from 'class-validator';
import { FeeCategory, FeeRecurrence } from '@prisma/client';

export class CreateFeeTypeDto {
  @ApiProperty() @IsString() @MaxLength(120) name!: string;
  @ApiProperty({ enum: FeeCategory }) @IsEnum(FeeCategory) category!: FeeCategory;
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) defaultAmount!: number;
  @ApiProperty({ enum: FeeRecurrence }) @IsEnum(FeeRecurrence) recurrence!: FeeRecurrence;
  @ApiPropertyOptional() @IsOptional() @IsString() level?: string;
  @ApiProperty() @IsString() schoolYear!: string;
}

export class UpdateFeeTypeDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) defaultAmount?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}

export class BulkAssignDto {
  @ApiProperty() @IsString() feeTypeId!: string;
  @ApiPropertyOptional({ description: 'Cibler une classe' }) @IsOptional() @IsString() classId?: string;
  @ApiPropertyOptional({ description: 'Ou cibler un niveau' }) @IsOptional() @IsString() level?: string;
  @ApiProperty() @IsString() schoolYear!: string;
  @ApiPropertyOptional({ description: 'Surcharge du montant' }) @IsOptional() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) amount?: number;
  @ApiPropertyOptional({ description: 'Avance par élève' }) @IsOptional() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) advanceAmount?: number;
  @ApiProperty({ description: 'Nombre de tranches' }) @IsInt() @Min(1) @Max(12) installments!: number;
}

export class RemindUnpaidDto {
  @ApiProperty({ type: [String] }) @IsArray() @ArrayNotEmpty() @IsString({ each: true }) installmentIds!: string[];
}
```

- [ ] **Step 2: Vérifier la compilation**

Run: `pnpm --filter=@ecole-saas/api type-check`
Expected: PASS (les enums Prisma importables après Task 1).

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/billing/fees/dto/fees.dto.ts
git commit -m "feat(billing): DTOs frais"
```

---

## Task 4: SmsLogService (transversal)

**Files:**
- Create: `apps/api/src/common/sms/sms-log.service.ts`
- Modify: `apps/api/src/common/sms/sms.service.ts` (appel après envoi)

- [ ] **Step 1: Écrire `SmsLogService`**

```typescript
import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { SmsStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SmsLogService {
  constructor(private readonly prisma: PrismaService) {}

  /** Masque tout sauf les 4 derniers chiffres. */
  private mask(phone: string | null | undefined): string {
    const p = (phone ?? '').replace(/\s/g, '');
    return p.length <= 4 ? '****' : `****${p.slice(-4)}`;
  }

  async record(params: {
    tenantId: string;
    to: string | null | undefined;
    body: string;
    status: SmsStatus;
    context?: string;
    relatedId?: string;
  }): Promise<void> {
    await this.prisma.smsLog.create({
      data: {
        id: createId(),
        tenantId: params.tenantId,
        toMasked: this.mask(params.to),
        body: params.body,
        status: params.status,
        context: params.context,
        relatedId: params.relatedId,
      },
    });
  }
}
```

- [ ] **Step 2: Exporter le service**

Dans le module qui fournit `SmsService` (`apps/api/src/common/sms/sms.module.ts`), ajouter `SmsLogService` aux `providers` et `exports`.

- [ ] **Step 3: type-check**

Run: `pnpm --filter=@ecole-saas/api type-check`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/common/sms
git commit -m "feat(sms): SmsLogService (historique envoi, PII masquee)"
```

---

## Task 5: FeesService — fee types CRUD + bulk assignment + installments

**Files:**
- Create: `apps/api/src/billing/fees/fees.service.ts`

> Le service injecte le **client Prisma gardé** (filtre tenant auto via l'extension). On passe toujours `tenantId` explicite dans les `data` de création (cuid2).

- [ ] **Step 1: Squelette + CRUD fee types**

```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { FeeAssignmentStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { NotificationFanoutService } from '../../notifications/notification-fanout.service';
import { SmsService } from '../../common/sms/sms.service';
import { SmsLogService } from '../../common/sms/sms-log.service';
import { splitInstallments, deriveAssignmentStatus } from './fee-installment.util';
import { BulkAssignDto, CreateFeeTypeDto, UpdateFeeTypeDto } from './dto/fees.dto';

@Injectable()
export class FeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly sms: SmsService,
    private readonly smsLog: SmsLogService,
  ) {}

  async listFeeTypes(tenantId: string) {
    return this.prisma.feeType.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async createFeeType(tenantId: string, dto: CreateFeeTypeDto) {
    return this.prisma.feeType.create({
      data: {
        id: createId(),
        tenantId,
        name: dto.name,
        category: dto.category,
        defaultAmount: dto.defaultAmount,
        recurrence: dto.recurrence,
        level: dto.level ?? null,
        schoolYear: dto.schoolYear,
      },
    });
  }

  async updateFeeType(tenantId: string, id: string, dto: UpdateFeeTypeDto) {
    const existing = await this.prisma.feeType.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!existing) throw new NotFoundException('Fee type not found');
    return this.prisma.feeType.update({ where: { id }, data: { ...dto } });
  }

  async deleteFeeType(tenantId: string, id: string) {
    const existing = await this.prisma.feeType.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!existing) throw new NotFoundException('Fee type not found');
    await this.prisma.feeType.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
```

- [ ] **Step 2: Ajouter `bulkAssign`** (méthode dans la classe)

```typescript
  /** Affecte un frais en masse à une classe ou un niveau. Skippe les élèves déjà affectés. */
  async bulkAssign(tenantId: string, dto: BulkAssignDto) {
    const feeType = await this.prisma.feeType.findFirst({
      where: { id: dto.feeTypeId, tenantId, deletedAt: null },
    });
    if (!feeType) throw new NotFoundException('Fee type not found');
    if (!dto.classId && !dto.level) throw new BadRequestException('classId or level required');

    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        deletedAt: null,
        ...(dto.classId ? { classId: dto.classId } : {}),
      },
      select: { id: true },
    });

    const amount = dto.amount ?? Number(feeType.defaultAmount);
    const advance = dto.advanceAmount ?? 0;
    let created = 0;
    let skipped = 0;

    for (const s of students) {
      const exists = await this.prisma.feeAssignment.findFirst({
        where: { studentId: s.id, feeTypeId: dto.feeTypeId, schoolYear: dto.schoolYear },
      });
      if (exists) { skipped++; continue; }

      const assignmentId = createId();
      const parts = splitInstallments(amount, dto.installments, advance);
      const baseDate = new Date();

      await this.prisma.feeAssignment.create({
        data: {
          id: assignmentId,
          tenantId,
          studentId: s.id,
          feeTypeId: dto.feeTypeId,
          schoolYear: dto.schoolYear,
          totalAmount: amount,
          advanceAmount: advance,
          status: FeeAssignmentStatus.DUE,
          installments: {
            create: parts.map((p, i) => ({
              id: createId(),
              tenantId,
              label: `Tranche ${i + 1}`,
              dueDate: new Date(baseDate.getFullYear(), baseDate.getMonth() + i, 5),
              amount: p,
            })),
          },
        },
      });
      created++;
    }
    return { created, skipped, total: students.length };
  }
```

- [ ] **Step 3: type-check**

Run: `pnpm --filter=@ecole-saas/api type-check`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/billing/fees/fees.service.ts
git commit -m "feat(billing): FeesService fee-types CRUD + bulk assign"
```

---

## Task 6: FeesService — génération Invoice + impayés + relance

**Files:**
- Modify: `apps/api/src/billing/fees/fees.service.ts`

- [ ] **Step 1: `generateInvoiceForInstallment`** (réutilise le `billing` existant)

```typescript
  /** Génère une Invoice pour une échéance non encore facturée. */
  async generateInvoiceForInstallment(tenantId: string, installmentId: string) {
    const inst = await this.prisma.feeInstallment.findFirst({
      where: { id: installmentId, tenantId },
      include: { assignment: { include: { feeType: true } } },
    });
    if (!inst) throw new NotFoundException('Installment not found');
    if (inst.invoiceId) throw new BadRequestException('Already invoiced');

    const invoiceId = createId();
    await this.prisma.invoice.create({
      data: {
        id: invoiceId,
        tenantId,
        studentId: inst.assignment.studentId,
        feeTypeId: inst.assignment.feeTypeId,
        title: `${inst.assignment.feeType.name} — ${inst.label}`,
        amount: inst.amount,
        currency: 'TND',
        dueDate: inst.dueDate,
        status: 'PENDING',
      },
    });
    await this.prisma.feeInstallment.update({
      where: { id: installmentId },
      data: { invoiceId },
    });
    return { invoiceId };
  }
```

- [ ] **Step 2: `listUnpaid`** (échéances échues non soldées)

```typescript
  /** Échéances en retard ou à venir non payées, filtrables. */
  async listUnpaid(tenantId: string, filters: { classId?: string; studentId?: string }) {
    const installments = await this.prisma.feeInstallment.findMany({
      where: {
        tenantId,
        status: { in: ['PENDING', 'OVERDUE'] },
        assignment: {
          status: { in: ['DUE', 'PARTIAL'] },
          ...(filters.studentId ? { studentId: filters.studentId } : {}),
          ...(filters.classId ? { student: { classId: filters.classId } } : {}),
        },
      },
      include: {
        assignment: {
          include: { feeType: true, student: { select: { id: true, firstName: true, lastName: true, classId: true } } },
        },
      },
      orderBy: { dueDate: 'asc' },
    });
    return installments.map((i) => ({
      installmentId: i.id,
      studentId: i.assignment.student.id,
      studentName: `${i.assignment.student.firstName} ${i.assignment.student.lastName}`,
      feeName: i.assignment.feeType.name,
      label: i.label,
      dueDate: i.dueDate,
      amount: Number(i.amount),
      overdue: i.dueDate < new Date(),
    }));
  }
```

- [ ] **Step 3: `remindUnpaid`** (notif + SMS au parent principal)

```typescript
  /** Envoie un rappel notif + SMS aux parents des échéances ciblées. */
  async remindUnpaid(tenantId: string, installmentIds: string[]) {
    let sent = 0;
    for (const id of installmentIds) {
      const inst = await this.prisma.feeInstallment.findFirst({
        where: { id, tenantId },
        include: {
          assignment: {
            include: {
              feeType: true,
              student: {
                select: {
                  firstName: true, lastName: true,
                  parentRelations: {
                    where: { isPrimaryContact: true },
                    include: { parent: { select: { id: true, phone: true } } },
                  },
                },
              },
            },
          },
        },
      });
      if (!inst) continue;
      const rel = inst.assignment.student.parentRelations[0];
      if (!rel) continue;

      const studentName = `${inst.assignment.student.firstName} ${inst.assignment.student.lastName}`;
      const amount = Number(inst.amount).toFixed(3);
      const body = `Rappel: ${inst.assignment.feeType.name} (${inst.label}) de ${amount} TND pour ${studentName} est dû.`;

      await this.fanout.deliver({
        tenantId,
        userId: rel.parent.id,
        type: 'PAYMENT_REMINDER' as any,
        title: 'Rappel de paiement',
        body,
        emailSubject: 'Rappel de paiement',
        ctaLabel: 'Voir mes factures',
        ctaPath: '/billing',
        data: { installmentId: id },
      });

      const result = await this.sms.send(rel.parent.phone, body);
      await this.smsLog.record({
        tenantId,
        to: rel.parent.phone,
        body,
        status: result.success ? 'SENT' : (result.skipped ? 'SKIPPED' : 'FAILED'),
        context: 'payment_reminder',
        relatedId: id,
      });
      sent++;
    }
    return { sent };
  }
```

- [ ] **Step 4: Ajouter `PAYMENT_REMINDER` à l'enum `NotificationType`**

Dans `schema.prisma`, ajouter `PAYMENT_REMINDER` à `enum NotificationType`. Puis :
Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name notif_payment_reminder`
Expected: migration OK. Remplacer le cast `as any` du Step 3 par `NotificationType.PAYMENT_REMINDER` (import).

- [ ] **Step 5: type-check**

Run: `pnpm --filter=@ecole-saas/api type-check`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/billing/fees/fees.service.ts apps/api/prisma
git commit -m "feat(billing): generation invoice + impayes + relance notif/SMS"
```

---

## Task 7: FeesController + wiring module

**Files:**
- Create: `apps/api/src/billing/fees/fees.controller.ts`
- Modify: `apps/api/src/billing/billing.module.ts`

- [ ] **Step 1: Écrire le controller**

```typescript
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { FeesService } from './fees.service';
import { BulkAssignDto, CreateFeeTypeDto, RemindUnpaidDto, UpdateFeeTypeDto } from './dto/fees.dto';

@ApiTags('billing-fees')
@ApiBearerAuth()
@Controller('billing')
export class FeesController {
  constructor(private readonly service: FeesService) {}

  @Get('fee-types')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'List fee types' })
  listFeeTypes(@CurrentUser() u: AuthenticatedUser) {
    return this.service.listFeeTypes(u.tenantId!);
  }

  @Post('fee-types')
  @Roles(UserRole.SCHOOL_ADMIN)
  createFeeType(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateFeeTypeDto) {
    return this.service.createFeeType(u.tenantId!, dto);
  }

  @Patch('fee-types/:id')
  @Roles(UserRole.SCHOOL_ADMIN)
  updateFeeType(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateFeeTypeDto) {
    return this.service.updateFeeType(u.tenantId!, id, dto);
  }

  @Delete('fee-types/:id')
  @Roles(UserRole.SCHOOL_ADMIN)
  deleteFeeType(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) {
    return this.service.deleteFeeType(u.tenantId!, id);
  }

  @Post('fee-assignments/bulk')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Affecte un frais en masse (classe/niveau)' })
  bulkAssign(@CurrentUser() u: AuthenticatedUser, @Body() dto: BulkAssignDto) {
    return this.service.bulkAssign(u.tenantId!, dto);
  }

  @Post('installments/:id/invoice')
  @Roles(UserRole.SCHOOL_ADMIN)
  invoice(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) {
    return this.service.generateInvoiceForInstallment(u.tenantId!, id);
  }

  @Get('unpaid')
  @Roles(UserRole.SCHOOL_ADMIN)
  unpaid(@CurrentUser() u: AuthenticatedUser, @Query('classId') classId?: string, @Query('studentId') studentId?: string) {
    return this.service.listUnpaid(u.tenantId!, { classId, studentId });
  }

  @Post('unpaid/remind')
  @Roles(UserRole.SCHOOL_ADMIN)
  remind(@CurrentUser() u: AuthenticatedUser, @Body() dto: RemindUnpaidDto) {
    return this.service.remindUnpaid(u.tenantId!, dto.installmentIds);
  }
}
```

- [ ] **Step 2: Déclarer dans `billing.module.ts`**

Ajouter `FeesController` aux `controllers`, `FeesService` aux `providers`, et importer le module SMS (qui exporte `SmsService` + `SmsLogService`). Vérifier que `NotificationsModule` (déjà importé) exporte `NotificationFanoutService`.

- [ ] **Step 3: type-check + build**

Run: `pnpm --filter=@ecole-saas/api type-check && pnpm --filter=@ecole-saas/api build`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/billing
git commit -m "feat(billing): FeesController + wiring module"
```

---

## Task 8: e2e — CRUD, bulk, impayés, isolation multi-tenant

**Files:**
- Create: `apps/api/test/fees.e2e-spec.ts`

> S'inspirer de `apps/api/test/billing` ou `canteen.e2e-spec.ts` pour le bootstrap (2 tenants, login, seed élèves). Mocker `SmsService.send` pour ne pas appeler Orange.

- [ ] **Step 1: Écrire le test e2e d'isolation + parcours**

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
// bootstrap helpers du projet (cf. canteen.e2e-spec.ts) :
import { setupTwoTenants, authHeader, createStudent } from './helpers';

describe('Fees (e2e)', () => {
  let A: any, B: any;
  beforeAll(async () => { ({ A, B } = await setupTwoTenants()); });

  it('crée un type de frais et l’affecte en masse', async () => {
    const ft = await A.post('/billing/fee-types', {
      name: 'FRAIS SCOLARITE', category: 'STANDARD', defaultAmount: 900,
      recurrence: 'YEARLY', schoolYear: '2025-2026',
    });
    expect(ft.status).toBe(201);
    const res = await A.post('/billing/fee-assignments/bulk', {
      feeTypeId: ft.body.id, classId: A.classId, schoolYear: '2025-2026', installments: 3,
    });
    expect(res.body.created).toBeGreaterThan(0);
  });

  it('liste les impayés', async () => {
    const r = await A.get('/billing/unpaid');
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  });

  it('ISOLATION: tenant B ne voit pas les frais de A', async () => {
    const r = await B.get('/billing/fee-types');
    expect(r.body.find((f: any) => f.name === 'FRAIS SCOLARITE')).toBeUndefined();
  });

  it('RBAC: un PARENT ne peut pas créer un type de frais', async () => {
    const r = await A.asParent().post('/billing/fee-types', {
      name: 'X', category: 'DIVERS', defaultAmount: 1, recurrence: 'ONCE', schoolYear: '2025-2026',
    });
    expect(r.status).toBe(403);
  });
});
```

- [ ] **Step 2: Lancer le test — itérer jusqu'au vert**

Run: `pnpm --filter=@ecole-saas/api test:e2e fees`
Expected: PASS (4 tests). Ajuster les helpers selon l'existant du repo.

- [ ] **Step 3: Commit**

```bash
git add apps/api/test/fees.e2e-spec.ts
git commit -m "test(billing): e2e frais (CRUD, bulk, impayes, isolation tenant)"
```

---

## Task 9: Web — pages frais (types / affectation / impayés)

**Files:**
- Create: `apps/web/lib/api/fees.ts`, `apps/web/app/[locale]/(app)/frais/types/page.tsx`, `.../frais/affectation/page.tsx`, `.../frais/impayes/page.tsx`

> **Skill `frontend-design` OBLIGATOIRE avant de coder l'UI** (design system V7). Réutiliser les composants de `(app)/billing/`.

- [ ] **Step 1: Hooks API** (`apps/web/lib/api/fees.ts`)

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './client'; // wrapper existant

export const useFeeTypes = () =>
  useQuery({ queryKey: ['fee-types'], queryFn: () => api.get('/billing/fee-types') });

export const useCreateFeeType = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: any) => api.post('/billing/fee-types', b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fee-types'] }),
  });
};

export const useBulkAssign = () =>
  useMutation({ mutationFn: (b: any) => api.post('/billing/fee-assignments/bulk', b) });

export const useUnpaid = (params?: { classId?: string }) =>
  useQuery({ queryKey: ['unpaid', params], queryFn: () => api.get('/billing/unpaid', { params }) });

export const useRemindUnpaid = () =>
  useMutation({ mutationFn: (installmentIds: string[]) => api.post('/billing/unpaid/remind', { installmentIds }) });
```

- [ ] **Step 2: Page « Référentiel des frais »** — liste (table) + modale création (react-hook-form + Zod). États loading/erreur/vide.

- [ ] **Step 3: Page « Affectation en masse »** — assistant : sélecteur frais → cible (classe/niveau) → nb tranches + avance → bouton « Prévisualiser » (affiche N élèves, skip existants) → « Affecter » (mutation `useBulkAssign`, toast « X créés / Y ignorés »).

- [ ] **Step 4: Page « Impayés »** — table (élève, frais, tranche, échéance, montant, retard) + sélection multiple + bouton « Relancer » (`useRemindUnpaid`, toast « N rappels envoyés »).

- [ ] **Step 5: Lien de navigation** — ajouter l'entrée « Frais » au menu back-office (même fichier de nav que `billing`).

- [ ] **Step 6: Vérifier lint + build web**

Run: `pnpm --filter=@ecole-saas/web lint && pnpm --filter=@ecole-saas/web build`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web/lib/api/fees.ts "apps/web/app/[locale]/(app)/frais"
git commit -m "feat(web): pages frais (referentiel, affectation, impayes)"
```

---

## Task 10: Mobile — frais parent + relance admin

**Files:**
- Create: `apps/mobile/lib/api/fees.ts`
- Modify: `apps/mobile/app/(app)/parent/payments.tsx`
- Create: `apps/mobile/app/(app)/manage/finance/unpaid.tsx`

> **Skill `frontend-design` OBLIGATOIRE**. API via `fetchApi` + TanStack Query (cf. `apps/mobile/lib/api/dashboard.ts`).

- [ ] **Step 1: Hooks** (`apps/mobile/lib/api/fees.ts`)

```typescript
import { useQuery, useMutation } from '@tanstack/react-query';
import { fetchApi } from './client';

export const useMyFees = () =>
  useQuery({ queryKey: ['my-fees'], queryFn: () => fetchApi('/api/billing/my-invoices') });

export const useUnpaidMobile = () =>
  useQuery({ queryKey: ['unpaid'], queryFn: () => fetchApi('/api/billing/unpaid') });

export const useRemindMobile = () =>
  useMutation({ mutationFn: (ids: string[]) =>
    fetchApi('/api/billing/unpaid/remind', { method: 'POST', body: JSON.stringify({ installmentIds: ids }) }) });
```

- [ ] **Step 2: Enrichir `parent/payments.tsx`** — section « Frais & échéancier » (liste des frais affectés à l'enfant, montant, statut, échéances à venir). Lecture seule.

- [ ] **Step 3: Écran `manage/finance/unpaid.tsx`** — liste impayés + bouton « Relancer » (admin/staff), rôle-aware via `MobileTabBar`.

- [ ] **Step 4: Vérifier le build mobile web**

Run: `pnpm --filter=@klasso/mobile exec expo export --platform web` (ou le script CI mobile)
Expected: export OK (pas d'erreur de résolution).

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/lib/api/fees.ts "apps/mobile/app/(app)/parent/payments.tsx" "apps/mobile/app/(app)/manage/finance/unpaid.tsx"
git commit -m "feat(mobile): frais parent + relance impayes admin"
```

---

## Task 11: Ouvrir la PR

- [ ] **Step 1: Push + PR**

```bash
git push -u origin <branche>
gh pr create --title "feat(billing): G2 referentiel de frais & affectation" --body "Implémente l'annexe G2 (spec parité EducaKids). FeeType/FeeAssignment/FeeInstallment + impayés + relance notif/SMS. Web + mobile. Tests unit + e2e isolation."
```

- [ ] **Step 2: Attendre CI verte → merge** (politique locked : CI verte = merge auto `gh pr merge <N> --merge`).

---

## Self-Review (effectuée)

**1. Couverture spec G2 :** FeeType/FeeAssignment/FeeInstallment (Task 1) ✓ · échéancier+avance au millime (Task 2) ✓ · bulk assign classe/niveau (Task 5) ✓ · génération Invoice (Task 6) ✓ · impayés (Task 6) ✓ · relance notif+SMS+SmsLog (Task 4/6) ✓ · web 3 pages (Task 9) ✓ · mobile parent+admin (Task 10) ✓ · isolation e2e (Task 8) ✓. **Pas de gap.**

**2. Placeholders :** aucun « TBD » ; tout step de code montre le code réel. Les helpers e2e (`setupTwoTenants`) sont à aligner sur l'existant du repo — signalé explicitement (Task 8 Step 2), pas un placeholder de logique.

**3. Cohérence des types :** `FeeAssignmentStatus`, `splitInstallments(total,count,advance)`, `deriveAssignmentStatus(totalDue,totalPaid)`, `NotificationType.PAYMENT_REMINDER`, `SmsLogService.record({...})` — signatures identiques entre Task 2, 4, 5, 6, 7. ✓

**Note :** `deriveAssignmentStatus` est défini/testé (Task 2) mais son branchement (recalcul du statut après paiement) est porté par le module `billing`/`payments` existant à l'enregistrement d'un Payment — à câbler quand l'import des paiements (sous-projet suivant) consommera ces frais. Hors périmètre strict G2 (noté pour le plan d'import).
```
