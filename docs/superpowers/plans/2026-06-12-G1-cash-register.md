# G1 — Caisse, dépenses, fournisseurs : Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Doter Klasso d'une caisse journalière (ouverture/clôture avec calcul d'écart), du suivi des dépenses et des fournisseurs, et du rattachement automatique des encaissements espèces aux paiements — parité avec `caissefinal`, `ChargeCaisse`, `Historique_Fermeture`, `depense*`, `fournisseur` d'EducaKids.

**Architecture:** Nouveau module NestJS `cash-register`. Quatre modèles Prisma (`CashRegisterSession`, `CashMovement`, `Expense`, `Supplier`) + champ `Payment.cashSessionId`. Règle clé : une seule session OPEN par tenant ; un `Payment` espèce sur session ouverte crée un `CashMovement(INCOME)` ; la clôture calcule `expectedAmount` et `variance` (logique pure testée en unit). UI web (caisse, clôtures, dépenses, fournisseurs) + mobile (consultation/clôture admin).

**Tech Stack:** NestJS 10 · Prisma 5 · `Decimal(10,3)` TND · class-validator · Vitest · Next.js 14 · Expo · `createId()` cuid2.

**Spec source:** `docs/superpowers/specs/2026-06-12-educakids-parity-master-design.md` (Annexe G1 + §0).

**Conventions (§0) :** IDs `createId()` ; argent `Decimal(10,3)` ; soft-delete ; tout modèle scopé → `TENANT_SCOPED_MODELS` + isolation e2e (R10) ; 🛑 checkpoint migration + 🛑 code paiement.

---

## File Structure

**API (créés) :**
- `apps/api/src/cash-register/cash-register.util.ts` — calculs purs (expected/variance).
- `apps/api/src/cash-register/cash-register.util.spec.ts` — unit tests.
- `apps/api/src/cash-register/cash-register.service.ts` — sessions + mouvements.
- `apps/api/src/cash-register/expenses.service.ts` — dépenses + fournisseurs.
- `apps/api/src/cash-register/cash-register.controller.ts` — `/cash-register`, `/expenses`, `/suppliers`.
- `apps/api/src/cash-register/cash-register.module.ts`
- `apps/api/src/cash-register/dto/cash-register.dto.ts`
- `apps/api/test/cash-register.e2e-spec.ts`

**API (modifiés) :**
- `apps/api/prisma/schema.prisma` — 4 modèles + enums + `Payment.cashSessionId`.
- `apps/api/src/common/prisma/tenant.extension.ts` — +4 modèles.
- `apps/api/src/payments/payments.service.ts` (ou billing `recordPayment`) — hook auto-mouvement caisse.
- `apps/api/src/app.module.ts` — importer `CashRegisterModule`.

**Web (créés) :** `(app)/caisse/page.tsx`, `(app)/caisse/closures/page.tsx`, `(app)/expenses/page.tsx`, `(app)/suppliers/page.tsx`, `apps/web/lib/api/cash-register.ts`.

**Mobile (créés) :** `apps/mobile/lib/api/cash-register.ts`, `apps/mobile/app/(app)/manage/finance/cash.tsx`.

---

## Task 1: Schéma Prisma — caisse, mouvements, dépenses, fournisseurs

**Files:** Modify `apps/api/prisma/schema.prisma`, `apps/api/src/common/prisma/tenant.extension.ts`

- [ ] **Step 1: Enums**

```prisma
enum CashSessionStatus { OPEN  CLOSED }
enum CashMovementKind  { INCOME  EXPENSE }
```

- [ ] **Step 2: Modèles** (cf. Annexe G1 de la spec, repris verbatim)

```prisma
model CashRegisterSession {
  id             String    @id
  tenantId       String
  openedById     String
  openedAt       DateTime  @default(now())
  openingFloat   Decimal   @db.Decimal(10, 3)
  closedById     String?
  closedAt       DateTime?
  countedAmount  Decimal?  @db.Decimal(10, 3)
  expectedAmount Decimal?  @db.Decimal(10, 3)
  variance       Decimal?  @db.Decimal(10, 3)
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
  id          String   @id
  tenantId    String
  sessionId   String
  kind        CashMovementKind
  amount      Decimal  @db.Decimal(10, 3)
  label       String
  paymentId   String?
  expenseId   String?
  createdById String
  createdAt   DateTime @default(now())
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  session     CashRegisterSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  @@index([tenantId, sessionId])
  @@map("cash_movements")
}

model Supplier {
  id        String   @id
  tenantId  String
  name      String
  phone     String?
  email     String?
  taxId     String?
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
  id           String   @id
  tenantId     String
  supplierId   String?
  category     String
  amount       Decimal  @db.Decimal(10, 3)
  paidAt       DateTime @db.Date
  method       String
  reference    String?
  notes        String?  @db.Text
  recordedById String
  deletedAt    DateTime?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  tenant       Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  supplier     Supplier? @relation(fields: [supplierId], references: [id], onDelete: SetNull)
  @@index([tenantId, paidAt])
  @@index([tenantId, category])
  @@map("expenses")
}
```

- [ ] **Step 3: `Payment.cashSessionId`** — ajouter `cashSessionId String?` au modèle `Payment` (nullable, backward-compat).

- [ ] **Step 4: Back-relations** — sur `Tenant` : `cashSessions`, `cashMovements`, `suppliers`, `expenses`.

- [ ] **Step 5: `TENANT_SCOPED_MODELS`** — ajouter `'CashRegisterSession'`, `'CashMovement'`, `'Supplier'`, `'Expense'`.

- [ ] **Step 6: 🛑 Checkpoint migration — valider puis générer**

Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name cash_register`
Expected: migration OK + types générés.

- [ ] **Step 7: Garde-fou**

Run: `pnpm --filter=@ecole-saas/api test tenant-scoped-models`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/api/prisma apps/api/src/common/prisma/tenant.extension.ts
git commit -m "feat(cash): schema caisse/mouvements/depenses/fournisseurs"
```

---

## Task 2: Fonctions pures — calcul de clôture

**Files:** Create `apps/api/src/cash-register/cash-register.util.ts` + `.spec.ts`

- [ ] **Step 1: Test qui échoue**

```typescript
import { describe, it, expect } from 'vitest';
import { computeExpected, computeVariance } from './cash-register.util';

describe('cash-register util', () => {
  it('expected = floor + income - expense', () => {
    expect(computeExpected(100, [
      { kind: 'INCOME', amount: 520 },
      { kind: 'INCOME', amount: 630 },
      { kind: 'EXPENSE', amount: 50 },
    ])).toBe(1200);
  });
  it('variance = compté - attendu (millime)', () => {
    expect(computeVariance(1200, 1199.5)).toBeCloseTo(-0.5, 3);
  });
  it('expected sans mouvement = floor', () => {
    expect(computeExpected(80, [])).toBe(80);
  });
});
```

- [ ] **Step 2: Échec**

Run: `pnpm --filter=@ecole-saas/api test cash-register.util`
Expected: FAIL.

- [ ] **Step 3: Implémenter**

```typescript
export type Movement = { kind: 'INCOME' | 'EXPENSE'; amount: number };

/** floor + Σ INCOME − Σ EXPENSE, arrondi au millime. */
export function computeExpected(openingFloat: number, movements: Movement[]): number {
  const sum = movements.reduce(
    (acc, m) => acc + (m.kind === 'INCOME' ? m.amount : -m.amount),
    openingFloat,
  );
  return Math.round(sum * 1000) / 1000;
}

/** countedAmount − expectedAmount, arrondi au millime. */
export function computeVariance(expected: number, counted: number): number {
  return Math.round((counted - expected) * 1000) / 1000;
}
```

- [ ] **Step 4: Vert**

Run: `pnpm --filter=@ecole-saas/api test cash-register.util`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/cash-register/cash-register.util.ts apps/api/src/cash-register/cash-register.util.spec.ts
git commit -m "feat(cash): util calcul cloture (expected/variance)"
```

---

## Task 3: DTOs

**Files:** Create `apps/api/src/cash-register/dto/cash-register.dto.ts`

- [ ] **Step 1: DTOs**

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, Min, MaxLength } from 'class-validator';
import { CashMovementKind } from '@prisma/client';

export class OpenSessionDto {
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) openingFloat!: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
export class CloseSessionDto {
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) countedAmount!: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
export class AddMovementDto {
  @ApiProperty({ enum: CashMovementKind }) @IsEnum(CashMovementKind) kind!: CashMovementKind;
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) amount!: number;
  @ApiProperty() @IsString() @MaxLength(160) label!: string;
}
export class CreateSupplierDto {
  @ApiProperty() @IsString() @MaxLength(160) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() taxId?: string;
}
export class CreateExpenseDto {
  @ApiProperty() @IsString() category!: string;
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) amount!: number;
  @ApiProperty() @IsString() paidAt!: string; // ISO date
  @ApiProperty() @IsString() method!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() supplierId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() reference?: string;
}
```

- [ ] **Step 2: type-check + Commit**

Run: `pnpm --filter=@ecole-saas/api type-check` → PASS
```bash
git add apps/api/src/cash-register/dto
git commit -m "feat(cash): DTOs"
```

---

## Task 4: CashRegisterService (sessions + mouvements + clôture)

**Files:** Create `apps/api/src/cash-register/cash-register.service.ts`

- [ ] **Step 1: open/current/addMovement**

```typescript
import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { CashSessionStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { computeExpected, computeVariance, Movement } from './cash-register.util';
import { AddMovementDto, CloseSessionDto, OpenSessionDto } from './dto/cash-register.dto';

@Injectable()
export class CashRegisterService {
  constructor(private readonly prisma: PrismaService) {}

  async open(tenantId: string, userId: string, dto: OpenSessionDto) {
    const existing = await this.prisma.cashRegisterSession.findFirst({
      where: { tenantId, status: CashSessionStatus.OPEN },
    });
    if (existing) throw new ConflictException('A cash session is already open');
    return this.prisma.cashRegisterSession.create({
      data: {
        id: createId(), tenantId, openedById: userId,
        openingFloat: dto.openingFloat, notes: dto.notes,
        status: CashSessionStatus.OPEN,
      },
    });
  }

  async current(tenantId: string) {
    const session = await this.prisma.cashRegisterSession.findFirst({
      where: { tenantId, status: CashSessionStatus.OPEN },
      include: { movements: true },
    });
    if (!session) return null;
    const movements: Movement[] = session.movements.map((m) => ({ kind: m.kind, amount: Number(m.amount) }));
    return { ...session, liveExpected: computeExpected(Number(session.openingFloat), movements) };
  }

  async addMovement(tenantId: string, userId: string, sessionId: string, dto: AddMovementDto) {
    const session = await this.prisma.cashRegisterSession.findFirst({
      where: { id: sessionId, tenantId, status: CashSessionStatus.OPEN },
    });
    if (!session) throw new NotFoundException('Open session not found');
    return this.prisma.cashMovement.create({
      data: { id: createId(), tenantId, sessionId, kind: dto.kind, amount: dto.amount, label: dto.label, createdById: userId },
    });
  }

  async close(tenantId: string, userId: string, sessionId: string, dto: CloseSessionDto) {
    const session = await this.prisma.cashRegisterSession.findFirst({
      where: { id: sessionId, tenantId, status: CashSessionStatus.OPEN },
      include: { movements: true },
    });
    if (!session) throw new NotFoundException('Open session not found');
    const movements: Movement[] = session.movements.map((m) => ({ kind: m.kind, amount: Number(m.amount) }));
    const expected = computeExpected(Number(session.openingFloat), movements);
    const variance = computeVariance(expected, dto.countedAmount);
    return this.prisma.cashRegisterSession.update({
      where: { id: sessionId },
      data: {
        status: CashSessionStatus.CLOSED, closedById: userId, closedAt: new Date(),
        countedAmount: dto.countedAmount, expectedAmount: expected, variance,
        notes: dto.notes ?? session.notes,
      },
    });
  }

  async closures(tenantId: string) {
    return this.prisma.cashRegisterSession.findMany({
      where: { tenantId, status: CashSessionStatus.CLOSED },
      orderBy: { closedAt: 'desc' }, take: 100,
    });
  }
}
```

- [ ] **Step 2: type-check + Commit**

Run: `pnpm --filter=@ecole-saas/api type-check` → PASS
```bash
git add apps/api/src/cash-register/cash-register.service.ts
git commit -m "feat(cash): CashRegisterService (open/movement/close/closures)"
```

---

## Task 5: ExpensesService (dépenses + fournisseurs + auto-mouvement)

**Files:** Create `apps/api/src/cash-register/expenses.service.ts`

- [ ] **Step 1: CRUD fournisseurs + création dépense (avec auto-mouvement si caisse ouverte et méthode cash)**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { CashMovementKind, CashSessionStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateExpenseDto, CreateSupplierDto } from './dto/cash-register.dto';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  listSuppliers(tenantId: string) {
    return this.prisma.supplier.findMany({ where: { tenantId, deletedAt: null }, orderBy: { name: 'asc' } });
  }
  createSupplier(tenantId: string, dto: CreateSupplierDto) {
    return this.prisma.supplier.create({ data: { id: createId(), tenantId, ...dto } });
  }
  async deleteSupplier(tenantId: string, id: string) {
    const s = await this.prisma.supplier.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!s) throw new NotFoundException('Supplier not found');
    await this.prisma.supplier.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  listExpenses(tenantId: string, filters: { category?: string; supplierId?: string }) {
    return this.prisma.expense.findMany({
      where: { tenantId, deletedAt: null, ...(filters.category ? { category: filters.category } : {}), ...(filters.supplierId ? { supplierId: filters.supplierId } : {}) },
      orderBy: { paidAt: 'desc' },
    });
  }

  async createExpense(tenantId: string, userId: string, dto: CreateExpenseDto) {
    const expenseId = createId();
    const expense = await this.prisma.expense.create({
      data: {
        id: expenseId, tenantId, supplierId: dto.supplierId ?? null,
        category: dto.category, amount: dto.amount, paidAt: new Date(dto.paidAt),
        method: dto.method, reference: dto.reference ?? null, recordedById: userId,
      },
    });
    // Auto-mouvement de caisse si dépense espèce et session ouverte
    if (dto.method === 'cash') {
      const session = await this.prisma.cashRegisterSession.findFirst({ where: { tenantId, status: CashSessionStatus.OPEN } });
      if (session) {
        await this.prisma.cashMovement.create({
          data: { id: createId(), tenantId, sessionId: session.id, kind: CashMovementKind.EXPENSE, amount: dto.amount, label: `Dépense: ${dto.category}`, expenseId, createdById: userId },
        });
      }
    }
    return expense;
  }
}
```

- [ ] **Step 2: type-check + Commit**

Run: `pnpm --filter=@ecole-saas/api type-check` → PASS
```bash
git add apps/api/src/cash-register/expenses.service.ts
git commit -m "feat(cash): ExpensesService + auto-mouvement caisse"
```

---

## Task 6: Hook paiement espèce → mouvement caisse

**Files:** Modify `apps/api/src/payments/payments.service.ts` (ou la méthode `recordPayment` de `billing.service.ts` qui crée un `Payment`)

> 🛑 Code paiement : modification ciblée et testée. Repérer la méthode qui crée un `Payment` (method `cash`) et y ajouter, dans la même opération, la création d'un `CashMovement(INCOME)` si une session est ouverte.

- [ ] **Step 1: Localiser la création de Payment**

Run: `grep -rn "prisma.payment.create" apps/api/src`
Expected: identifier le(s) call site(s) (billing.service `recordPayment`).

- [ ] **Step 2: Injecter le rattachement caisse**

Après la création du `Payment` (si `payment.method === 'cash'`), ajouter :
```typescript
if (created.method === 'cash') {
  const session = await this.prisma.cashRegisterSession.findFirst({
    where: { tenantId, status: 'OPEN' },
  });
  if (session) {
    await this.prisma.cashMovement.create({
      data: {
        id: createId(), tenantId, sessionId: session.id,
        kind: 'INCOME', amount: created.amount,
        label: `Encaissement facture`, paymentId: created.id, createdById: userId,
      },
    });
    await this.prisma.payment.update({ where: { id: created.id }, data: { cashSessionId: session.id } });
  }
}
```
(adapter `tenantId`/`userId` aux signatures existantes ; importer `createId`.)

- [ ] **Step 3: Mettre à jour le spec unit de billing/payments**

S'assurer que `billing.service.spec.ts` (ou `payments.service.spec.ts`) couvre : paiement cash hors session → pas de mouvement ; paiement cash avec session → 1 mouvement INCOME. Mocker `cashRegisterSession.findFirst`.

Run: `pnpm --filter=@ecole-saas/api test billing.service`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/payments apps/api/src/billing
git commit -m "feat(cash): encaissement cash -> mouvement caisse auto"
```

---

## Task 7: Controller + module + wiring

**Files:** Create `cash-register.controller.ts`, `cash-register.module.ts` ; Modify `app.module.ts`

- [ ] **Step 1: Controller**

```typescript
import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CashRegisterService } from './cash-register.service';
import { ExpensesService } from './expenses.service';
import { AddMovementDto, CloseSessionDto, CreateExpenseDto, CreateSupplierDto, OpenSessionDto } from './dto/cash-register.dto';

@ApiTags('cash-register')
@ApiBearerAuth()
@Controller()
export class CashRegisterController {
  constructor(private readonly cash: CashRegisterService, private readonly exp: ExpensesService) {}

  @Post('cash-register/open') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  open(@CurrentUser() u: AuthenticatedUser, @Body() dto: OpenSessionDto) { return this.cash.open(u.tenantId!, u.id, dto); }

  @Get('cash-register/current') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  current(@CurrentUser() u: AuthenticatedUser) { return this.cash.current(u.tenantId!); }

  @Post('cash-register/:id/movements') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  move(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string, @Body() dto: AddMovementDto) { return this.cash.addMovement(u.tenantId!, u.id, id, dto); }

  @Post('cash-register/:id/close') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  close(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string, @Body() dto: CloseSessionDto) { return this.cash.close(u.tenantId!, u.id, id, dto); }

  @Get('cash-register/closures') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  closures(@CurrentUser() u: AuthenticatedUser) { return this.cash.closures(u.tenantId!); }

  @Get('suppliers') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  suppliers(@CurrentUser() u: AuthenticatedUser) { return this.exp.listSuppliers(u.tenantId!); }
  @Post('suppliers') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  addSupplier(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateSupplierDto) { return this.exp.createSupplier(u.tenantId!, dto); }
  @Delete('suppliers/:id') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  delSupplier(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) { return this.exp.deleteSupplier(u.tenantId!, id); }

  @Get('expenses') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  expenses(@CurrentUser() u: AuthenticatedUser, @Query('category') category?: string, @Query('supplierId') supplierId?: string) { return this.exp.listExpenses(u.tenantId!, { category, supplierId }); }
  @Post('expenses') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  addExpense(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateExpenseDto) { return this.exp.createExpense(u.tenantId!, u.id, dto); }
}
```

- [ ] **Step 2: Module + app.module**

```typescript
// cash-register.module.ts
import { Module } from '@nestjs/common';
import { CashRegisterController } from './cash-register.controller';
import { CashRegisterService } from './cash-register.service';
import { ExpensesService } from './expenses.service';

@Module({
  controllers: [CashRegisterController],
  providers: [CashRegisterService, ExpensesService],
  exports: [CashRegisterService],
})
export class CashRegisterModule {}
```
Ajouter `CashRegisterModule` aux `imports` de `app.module.ts`.

- [ ] **Step 3: build + Commit**

Run: `pnpm --filter=@ecole-saas/api build` → PASS
```bash
git add apps/api/src/cash-register apps/api/src/app.module.ts
git commit -m "feat(cash): controller + module wiring"
```

---

## Task 8: e2e — parcours + isolation

**Files:** Create `apps/api/test/cash-register.e2e-spec.ts`

- [ ] **Step 1: Test**

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import { setupTwoTenants } from './helpers';

describe('CashRegister (e2e)', () => {
  let A: any, B: any;
  beforeAll(async () => { ({ A, B } = await setupTwoTenants()); });

  it('ouvre, ajoute des mouvements, clôture avec écart', async () => {
    const open = await A.post('/cash-register/open', { openingFloat: 100 });
    expect(open.status).toBe(201);
    const sid = open.body.id;
    await A.post(`/cash-register/${sid}/movements`, { kind: 'INCOME', amount: 520, label: 'paiement' });
    await A.post(`/cash-register/${sid}/movements`, { kind: 'EXPENSE', amount: 20, label: 'achat' });
    const close = await A.post(`/cash-register/${sid}/close`, { countedAmount: 599.5 });
    expect(Number(close.body.expectedAmount)).toBe(600);
    expect(Number(close.body.variance)).toBeCloseTo(-0.5, 3);
  });

  it('refuse une 2e session ouverte', async () => {
    await A.post('/cash-register/open', { openingFloat: 50 });
    const dup = await A.post('/cash-register/open', { openingFloat: 50 });
    expect(dup.status).toBe(409);
  });

  it('ISOLATION: B ne voit pas les clôtures de A', async () => {
    const r = await B.get('/cash-register/closures');
    expect(r.body.length).toBe(0);
  });
});
```

- [ ] **Step 2: Vert**

Run: `pnpm --filter=@ecole-saas/api test:e2e cash-register`
Expected: PASS (aligner helpers sur l'existant).

- [ ] **Step 3: Commit**

```bash
git add apps/api/test/cash-register.e2e-spec.ts
git commit -m "test(cash): e2e parcours cloture + isolation tenant"
```

---

## Task 9: Web — caisse, clôtures, dépenses, fournisseurs

**Files:** `(app)/caisse/page.tsx`, `(app)/caisse/closures/page.tsx`, `(app)/expenses/page.tsx`, `(app)/suppliers/page.tsx`, `apps/web/lib/api/cash-register.ts`

> **Skill `frontend-design` OBLIGATOIRE**.

- [ ] **Step 1: Hooks** — `useCurrentSession`, `useOpenSession`, `useAddMovement`, `useCloseSession`, `useClosures`, `useExpenses/useCreateExpense`, `useSuppliers/useCreateSupplier` (pattern TanStack Query identique à `apps/web/lib/api/fees.ts` de G2).

- [ ] **Step 2: Page Caisse** — encart « Caisse du jour » : si fermée → bouton « Ouvrir » (modale `openingFloat`) ; si ouverte → floor, total INCOME, total EXPENSE, `liveExpected`, ruban des mouvements, bouton « Clôturer » (modale `countedAmount` → affiche écart).

- [ ] **Step 3: Page Clôtures** — table historique (date, opérateur, attendu, compté, écart coloré).

- [ ] **Step 4: Pages Dépenses & Fournisseurs** — listes + modales de création.

- [ ] **Step 5: Navigation** — entrées « Caisse », « Dépenses », « Fournisseurs » au menu (section finance).

- [ ] **Step 6: lint + build**

Run: `pnpm --filter=@ecole-saas/web lint && pnpm --filter=@ecole-saas/web build` → PASS

- [ ] **Step 7: Commit**

```bash
git add apps/web/lib/api/cash-register.ts "apps/web/app/[locale]/(app)/caisse" "apps/web/app/[locale]/(app)/expenses" "apps/web/app/[locale]/(app)/suppliers"
git commit -m "feat(web): caisse, clotures, depenses, fournisseurs"
```

---

## Task 10: Mobile — caisse du jour (admin/staff)

**Files:** Create `apps/mobile/lib/api/cash-register.ts`, `apps/mobile/app/(app)/manage/finance/cash.tsx`

> **Skill `frontend-design` OBLIGATOIRE**. `fetchApi` + TanStack Query.

- [ ] **Step 1: Hooks** — `useCurrentSession`, `useCloseSession` (consultation + clôture ; création dépense/fournisseur reste web-first).

- [ ] **Step 2: Écran `manage/finance/cash.tsx`** — état caisse du jour (floor, encaissé, dépensé, attendu) + bouton clôturer. Rôle-aware (SCHOOL_ADMIN/STAFF) via `MobileTabBar`.

- [ ] **Step 3: build mobile web**

Run: script export Expo web → OK

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/lib/api/cash-register.ts "apps/mobile/app/(app)/manage/finance/cash.tsx"
git commit -m "feat(mobile): caisse du jour (consultation + cloture)"
```

---

## Task 11: PR

- [ ] **Step 1: Push + PR + merge sur CI verte** (cf. politique locked).
```bash
git push -u origin <branche>
gh pr create --title "feat(cash): G1 caisse, depenses, fournisseurs" --body "Annexe G1 (parité EducaKids). Caisse journalière + clôture/écart, dépenses, fournisseurs, encaissement cash auto. Web + mobile. Unit + e2e isolation."
```

---

## Self-Review (effectuée)

**1. Couverture spec G1 :** 4 modèles (Task 1) ✓ · une seule session OPEN (Task 4 `open` 409) ✓ · auto-mouvement paiement cash (Task 6) ✓ · clôture expected/variance (Task 2/4) ✓ · historique clôtures (Task 4) ✓ · dépenses + auto-mouvement (Task 5) ✓ · fournisseurs (Task 5) ✓ · web 4 pages (Task 9) ✓ · mobile admin (Task 10) ✓ · isolation e2e (Task 8) ✓. **Pas de gap.**

**2. Placeholders :** aucun. Helpers e2e à aligner sur l'existant — signalé (Task 8). Le call-site exact de `prisma.payment.create` est localisé par grep (Task 6 Step 1) plutôt que supposé.

**3. Cohérence des types :** `computeExpected(floor, movements)`, `computeVariance(expected, counted)`, `CashMovementKind`, `CashSessionStatus.OPEN`, `Payment.cashSessionId` — cohérents entre Task 1, 2, 4, 5, 6. ✓

**Cas limite couvert :** immuabilité post-clôture (les méthodes `close`/`addMovement` exigent `status: OPEN` → 404 si CLOSED). Suppression dépense liée à session CLOSED : à renforcer côté `deleteExpense` (non implémenté ici car la spec ne l'expose pas en endpoint ; à ajouter si besoin UI).
```
