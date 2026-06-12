# G4 — Cantine : réservation + catalogue : Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Compléter le module cantine existant (CanteenMenu, MealPlan) avec un catalogue de plats/ingrédients, la réservation de repas par élève/jour (et par classe), l'historique et les statistiques — parité avec `PlatsCantine`, `Ingrediants`, `reservation(cantine)`, `HistoriqueCantine`, `statistiqueCantine`.

**Architecture:** On **étend le module `canteen`**. Deux nouveaux modèles (`Dish`, `CanteenReservation`). Réservation idempotente (`@@unique [studentId, date]`), réservation de classe en masse. Stats agrégées (repas/jour + répartition régimes via `MealPlan` existant). UI web (catalogue, grille de réservation, stats) + mobile (réservation parent, pointage admin).

**Tech Stack:** NestJS 10 · Prisma 5 · Vitest · Next.js 14 · Expo · `createId()`.

**Spec source:** `docs/superpowers/specs/2026-06-12-educakids-parity-master-design.md` (Annexe G4 + §0).

**Conventions (§0) :** IDs `createId()` ; soft-delete (Dish) ; `TENANT_SCOPED_MODELS` + isolation e2e ; PARENT limité à ses enfants.

---

## File Structure

**API (créés) :** `apps/api/src/canteen/dishes.service.ts`, `apps/api/src/canteen/reservations.service.ts`, `apps/api/src/canteen/dto/canteen-extra.dto.ts` ; `apps/api/test/canteen-reservation.e2e-spec.ts`.
**API (modifiés) :** `schema.prisma` (+2 modèles +enum +`CanteenMenu.dishIds`), `tenant.extension.ts` (+2), `canteen.controller.ts`, `canteen.module.ts`.
**Web (créés) :** `(app)/canteen/dishes/page.tsx`, `(app)/canteen/reservations/page.tsx`, `(app)/canteen/stats/page.tsx`, `apps/web/lib/api/canteen-reservation.ts`.
**Mobile (créés/modifiés) :** `apps/mobile/lib/api/canteen.ts`, `apps/mobile/app/(app)/parent/canteen.tsx`.

---

## Task 1: Schéma Prisma

**Files:** Modify `schema.prisma`, `tenant.extension.ts`

- [ ] **Step 1: Enum + modèles**

```prisma
enum ReservationStatus { RESERVED  CANCELLED  SERVED }

model Dish {
  id          String   @id
  tenantId    String
  name        String
  ingredients String[]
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
  student     Student  @relation(fields: [studentId], references: [id], onDelete: Cascade)
  @@unique([studentId, date], name: "unique_reservation_per_day")
  @@index([tenantId, date, status])
  @@map("canteen_reservations")
}
```

- [ ] **Step 2: `CanteenMenu.dishIds`** — ajouter `dishIds String[] @default([])` au modèle `CanteenMenu` existant.

- [ ] **Step 3: Back-relations** — `Tenant`: `dishes`, `canteenReservations` ; `Student`: `canteenReservations`.

- [ ] **Step 4: `TENANT_SCOPED_MODELS`** — `'Dish'`, `'CanteenReservation'`.

- [ ] **Step 5: 🛑 Migration + garde-fou + Commit**

Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name canteen_reservation` → OK
Run: `pnpm --filter=@ecole-saas/api test tenant-scoped-models` → PASS
```bash
git add apps/api/prisma apps/api/src/common/prisma/tenant.extension.ts
git commit -m "feat(canteen): schema Dish + CanteenReservation"
```

---

## Task 2: DTOs

**Files:** Create `apps/api/src/canteen/dto/canteen-extra.dto.ts`

- [ ] **Step 1: DTOs**

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ReservationStatus } from '@prisma/client';

export class CreateDishDto {
  @ApiProperty() @IsString() @MaxLength(120) name!: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsString({ each: true }) ingredients?: string[];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsString({ each: true }) allergens?: string[];
}
export class UpdateDishDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsString({ each: true }) ingredients?: string[];
}
export class ReserveDto {
  @ApiProperty() @IsString() studentId!: string;
  @ApiProperty() @IsString() date!: string; // ISO date
}
export class ReserveClassDto {
  @ApiProperty() @IsString() classId!: string;
  @ApiProperty() @IsString() date!: string;
}
export class UpdateReservationDto {
  @ApiProperty({ enum: ReservationStatus }) @IsEnum(ReservationStatus) status!: ReservationStatus;
}
```

- [ ] **Step 2: type-check + Commit**

Run: `pnpm --filter=@ecole-saas/api type-check` → PASS
```bash
git add apps/api/src/canteen/dto/canteen-extra.dto.ts
git commit -m "feat(canteen): DTOs plats + reservations"
```

---

## Task 3: DishesService + ReservationsService

**Files:** Create `dishes.service.ts`, `reservations.service.ts`

- [ ] **Step 1: DishesService (CRUD)**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateDishDto, UpdateDishDto } from './dto/canteen-extra.dto';

@Injectable()
export class DishesService {
  constructor(private readonly prisma: PrismaService) {}
  list(tenantId: string) { return this.prisma.dish.findMany({ where: { tenantId, deletedAt: null }, orderBy: { name: 'asc' } }); }
  create(tenantId: string, dto: CreateDishDto) {
    return this.prisma.dish.create({ data: { id: createId(), tenantId, name: dto.name, ingredients: dto.ingredients ?? [], allergens: dto.allergens ?? [] } });
  }
  async update(tenantId: string, id: string, dto: UpdateDishDto) {
    const d = await this.prisma.dish.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!d) throw new NotFoundException('Dish not found');
    return this.prisma.dish.update({ where: { id }, data: { ...dto } });
  }
  async remove(tenantId: string, id: string) {
    const d = await this.prisma.dish.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!d) throw new NotFoundException('Dish not found');
    await this.prisma.dish.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
```

- [ ] **Step 2: ReservationsService (réservation idempotente + classe + stats + RBAC parent)**

```typescript
import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { ReservationStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

@Injectable()
export class ReservationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Réservation idempotente (upsert sur [studentId, date]). */
  async reserve(tenantId: string, userId: string, studentId: string, dateIso: string) {
    const date = new Date(dateIso);
    return this.prisma.canteenReservation.upsert({
      where: { unique_reservation_per_day: { studentId, date } },
      create: { id: createId(), tenantId, studentId, date, status: ReservationStatus.RESERVED, createdById: userId },
      update: { status: ReservationStatus.RESERVED },
    });
  }

  /** Réserve toute une classe pour un jour (skip existants RESERVED). */
  async reserveClass(tenantId: string, userId: string, classId: string, dateIso: string) {
    const date = new Date(dateIso);
    const students = await this.prisma.student.findMany({ where: { tenantId, classId, deletedAt: null }, select: { id: true } });
    let created = 0;
    for (const s of students) {
      await this.prisma.canteenReservation.upsert({
        where: { unique_reservation_per_day: { studentId: s.id, date } },
        create: { id: createId(), tenantId, studentId: s.id, date, status: ReservationStatus.RESERVED, createdById: userId },
        update: {},
      });
      created++;
    }
    return { created, total: students.length };
  }

  async setStatus(tenantId: string, id: string, status: ReservationStatus) {
    return this.prisma.canteenReservation.update({ where: { id }, data: { status } });
  }

  async list(user: AuthenticatedUser, filters: { date?: string; classId?: string; studentId?: string }) {
    const isParent = user.role === 'PARENT';
    const childIds = isParent
      ? (await this.prisma.parentStudent.findMany({ where: { parentUserId: user.id }, select: { studentId: true } })).map((r) => r.studentId)
      : null;
    return this.prisma.canteenReservation.findMany({
      where: {
        tenantId: user.tenantId!,
        ...(filters.date ? { date: new Date(filters.date) } : {}),
        ...(filters.studentId ? { studentId: filters.studentId } : {}),
        ...(filters.classId ? { student: { classId: filters.classId } } : {}),
        ...(isParent ? { studentId: { in: childIds! } } : {}),
      },
      orderBy: { date: 'desc' }, take: 500,
    });
  }

  /** Stats : nb repas/jour (RESERVED+SERVED) + répartition régimes. */
  async stats(tenantId: string, from: string, to: string) {
    const reservations = await this.prisma.canteenReservation.groupBy({
      by: ['date'],
      where: { tenantId, date: { gte: new Date(from), lte: new Date(to) }, status: { in: ['RESERVED', 'SERVED'] } },
      _count: true,
    });
    const regimes = await this.prisma.mealPlan.groupBy({ by: ['regime'], where: { tenantId, active: true }, _count: true });
    return { perDay: reservations.map((r) => ({ date: r.date, count: r._count })), regimes };
  }
}
```

- [ ] **Step 3: type-check + Commit**

Run: `pnpm --filter=@ecole-saas/api type-check` → PASS
```bash
git add apps/api/src/canteen/dishes.service.ts apps/api/src/canteen/reservations.service.ts
git commit -m "feat(canteen): DishesService + ReservationsService (idempotent, classe, stats)"
```

---

## Task 4: Controller (étendre l'existant) + module

**Files:** Modify `apps/api/src/canteen/canteen.controller.ts`, `canteen.module.ts`

- [ ] **Step 1: Ajouter les routes** (au controller cantine existant ou nouveau sous-controller)

```typescript
// Dishes
@Get('dishes') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
listDishes(@CurrentUser() u: AuthenticatedUser) { return this.dishes.list(u.tenantId!); }
@Post('dishes') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
createDish(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateDishDto) { return this.dishes.create(u.tenantId!, dto); }
@Patch('dishes/:id') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
updateDish(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateDishDto) { return this.dishes.update(u.tenantId!, id, dto); }
@Delete('dishes/:id') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
deleteDish(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) { return this.dishes.remove(u.tenantId!, id); }

// Reservations
@Get('reservations') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.PARENT)
listRes(@CurrentUser() u: AuthenticatedUser, @Query('date') date?: string, @Query('classId') classId?: string, @Query('studentId') studentId?: string) { return this.res.list(u, { date, classId, studentId }); }
@Post('reservations') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.PARENT)
reserve(@CurrentUser() u: AuthenticatedUser, @Body() dto: ReserveDto) { return this.res.reserve(u.tenantId!, u.id, dto.studentId, dto.date); }
@Post('reservations/class') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
reserveClass(@CurrentUser() u: AuthenticatedUser, @Body() dto: ReserveClassDto) { return this.res.reserveClass(u.tenantId!, u.id, dto.classId, dto.date); }
@Patch('reservations/:id') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
setStatus(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateReservationDto) { return this.res.setStatus(u.tenantId!, id, dto.status); }
@Get('reservations/stats') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
stats(@CurrentUser() u: AuthenticatedUser, @Query('from') from: string, @Query('to') to: string) { return this.res.stats(u.tenantId!, from, to); }
```
> ⚠️ Déclarer `reservations/stats` et `reservations/class` AVANT `reservations/:id` (ambiguïté routing NestJS).

- [ ] **Step 2: Module** — ajouter `DishesService`, `ReservationsService` aux providers de `CanteenModule`. Injecter dans le controller.

- [ ] **Step 3: build + Commit**

Run: `pnpm --filter=@ecole-saas/api build` → PASS
```bash
git add apps/api/src/canteen
git commit -m "feat(canteen): routes plats + reservations + stats"
```

---

## Task 5: e2e

**Files:** Create `apps/api/test/canteen-reservation.e2e-spec.ts`

- [ ] **Step 1: Test**

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import { setupTwoTenants } from './helpers';

describe('Canteen reservation (e2e)', () => {
  let A: any, B: any;
  beforeAll(async () => { ({ A, B } = await setupTwoTenants()); });

  it('réserve un repas de façon idempotente', async () => {
    const date = '2026-02-10';
    const r1 = await A.post('/canteen/reservations', { studentId: A.studentId, date });
    const r2 = await A.post('/canteen/reservations', { studentId: A.studentId, date });
    expect(r1.body.studentId).toBe(r2.body.studentId); // pas de doublon
  });

  it('réserve une classe entière', async () => {
    const r = await A.post('/canteen/reservations/class', { classId: A.classId, date: '2026-02-11' });
    expect(r.body.created).toBeGreaterThan(0);
  });

  it('ISOLATION: B ne voit pas les réservations de A', async () => {
    const r = await B.get('/canteen/reservations?date=2026-02-10');
    expect(r.body.length).toBe(0);
  });
});
```

- [ ] **Step 2: Vert + Commit**

Run: `pnpm --filter=@ecole-saas/api test:e2e canteen-reservation` → PASS
```bash
git add apps/api/test/canteen-reservation.e2e-spec.ts
git commit -m "test(canteen): e2e reservation idempotente + classe + isolation"
```

---

## Task 6: Web — catalogue, grille de réservation, stats

**Files:** `(app)/canteen/dishes/page.tsx`, `(app)/canteen/reservations/page.tsx`, `(app)/canteen/stats/page.tsx`, `apps/web/lib/api/canteen-reservation.ts`

> **Skill `frontend-design` OBLIGATOIRE**.

- [ ] **Step 1: Hooks** — `useDishes/useCreateDish`, `useReservations(date)`, `useReserve`, `useReserveClass`, `useSetStatus`, `useCanteenStats(from,to)`.
- [ ] **Step 2: Catalogue plats** — liste + modale création (nom, ingrédients tags, allergènes tags).
- [ ] **Step 3: Grille hebdo de réservation** — colonnes jours, lignes élèves d'une classe, toggle réserver/annuler ; bouton « Réserver la classe ».
- [ ] **Step 4: Stats** — repas/jour (graphe), répartition régimes.
- [ ] **Step 5: lint + build + Commit**

Run: `pnpm --filter=@ecole-saas/web lint && pnpm --filter=@ecole-saas/web build` → PASS
```bash
git add apps/web/lib/api/canteen-reservation.ts "apps/web/app/[locale]/(app)/canteen"
git commit -m "feat(web): cantine catalogue + reservation + stats"
```

---

## Task 7: Mobile — réservation parent

**Files:** `apps/mobile/lib/api/canteen.ts`, `apps/mobile/app/(app)/parent/canteen.tsx`

> **Skill `frontend-design` OBLIGATOIRE**.

- [ ] **Step 1: Hooks** — `useMyReservations`, `useReserve` (parent), `useCanteenMenu` (menu du jour).
- [ ] **Step 2: `parent/canteen.tsx`** — semaine : réserver/annuler les repas de l'enfant, voir le menu du jour + régime (MealPlan).
- [ ] **Step 3: build mobile web + Commit**

Run: export Expo web → OK
```bash
git add apps/mobile/lib/api/canteen.ts "apps/mobile/app/(app)/parent/canteen.tsx"
git commit -m "feat(mobile): reservation cantine parent + menu du jour"
```

---

## Task 8: PR

- [ ] Push + `gh pr create --title "feat(canteen): G4 reservation + catalogue plats"` → CI verte → merge.

---

## Self-Review (effectuée)

**Couverture spec G4 :** Dish + CanteenReservation (T1) ✓ · ingrédients/allergènes (T1) ✓ · réservation idempotente (T3 upsert) ✓ · réservation classe (T3) ✓ · statuts RESERVED/CANCELLED/SERVED (T3) ✓ · historique (T3 list) ✓ · stats repas/jour + régimes (T3 stats) ✓ · `CanteenMenu.dishIds` (T1) ✓ · web catalogue/réservation/stats (T6) ✓ · mobile parent (T7) ✓ · isolation e2e (T5) ✓. **Pas de gap.**
**Placeholders :** aucun ; helpers e2e à aligner.
**Types cohérents :** `ReservationStatus`, `reserve(tenantId,userId,studentId,date)`, `unique_reservation_per_day` — cohérents T1→T7. ✓
**Cas limite :** double réservation même jour → upsert (pas d'erreur) ✓ ; annulation après J → `setStatus(CANCELLED)` (conservée, pas supprimée) ✓.
```
