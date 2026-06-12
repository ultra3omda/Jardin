# G6 — Rendez-vous parents : Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Configuration de créneaux par staff/enseignant, prise de RDV par les parents, confirmation/annulation + rappel (notif + SMS) — parité avec `appointment`, `appointmentConfig`, `appointmentType`.

**Architecture:** Nouveau module `appointments`. Trois modèles (`AppointmentType`, `AppointmentSlot`, `Appointment`). Anti-double-booking via `Appointment.slotId @unique` + transaction. Confirmation déclenche notif + SMS (`SmsService` + `SmsLog`). Web (agenda staff) + mobile (réservation parent, gestion staff).

**Tech Stack:** NestJS 10 · Prisma 5 · `SmsService` + `SmsLogService` (cf. G2 Task 4) · `NotificationFanoutService` · Vitest · Next.js · Expo.

**Spec source:** Annexe G6 + §0.

**Dépendance :** `SmsLogService` (créé en G2 Task 4). Si G2 non encore livré, créer `SmsLogService` ici en premier (même code).

**Conventions (§0) :** `createId()` ; `TENANT_SCOPED_MODELS` + isolation e2e ; PARENT ne réserve que pour lui.

---

## File Structure
**API (créés) :** `appointments/appointments.service.ts`, `appointments.controller.ts`, `appointments.module.ts`, `dto/appointments.dto.ts` ; `apps/api/test/appointments.e2e-spec.ts`.
**API (modifiés) :** `schema.prisma` (+3 modèles +enum), `tenant.extension.ts` (+3), `app.module.ts`, `NotificationType` (+`APPOINTMENT`).
**Web :** `(app)/appointments/page.tsx` + `apps/web/lib/api/appointments.ts`.
**Mobile :** `apps/mobile/app/(app)/parent/appointments.tsx`, `apps/mobile/app/(app)/manage/appointments.tsx` + `apps/mobile/lib/api/appointments.ts`.

---

## Task 1: Schéma Prisma

- [ ] **Step 1: Enum + modèles** (Annexe G6 verbatim)

```prisma
enum AppointmentStatus { REQUESTED  CONFIRMED  CANCELLED  COMPLETED  NO_SHOW }

model AppointmentType {
  id          String   @id
  tenantId    String
  name        String
  durationMin Int      @default(20)
  active      Boolean  @default(true)
  deletedAt   DateTime?
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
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

- [ ] **Step 2: Back-relations** `Tenant`: `appointmentTypes`, `appointmentSlots`, `appointments`. Ajouter `APPOINTMENT` à `NotificationType`.
- [ ] **Step 3: `TENANT_SCOPED_MODELS`** — `'AppointmentType'`, `'AppointmentSlot'`, `'Appointment'`.
- [ ] **Step 4: 🛑 Migration + garde-fou + Commit**

Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name appointments` → OK ; `... test tenant-scoped-models` → PASS
```bash
git add apps/api/prisma apps/api/src/common/prisma/tenant.extension.ts
git commit -m "feat(appointments): schema type/slot/appointment"
```

---

## Task 2: DTOs

- [ ] **Step 1:**

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, Min, MaxLength } from 'class-validator';
import { AppointmentStatus } from '@prisma/client';
export class CreateTypeDto {
  @ApiProperty() @IsString() @MaxLength(120) name!: string;
  @ApiProperty() @IsInt() @Min(5) durationMin!: number;
}
export class CreateSlotDto {
  @ApiProperty() @IsString() staffUserId!: string;
  @ApiProperty() @IsString() startsAt!: string;
  @ApiProperty() @IsString() endsAt!: string;
}
export class BookDto {
  @ApiProperty() @IsString() slotId!: string;
  @ApiProperty() @IsString() typeId!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() studentId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;
}
export class StatusDto { @ApiProperty({ enum: AppointmentStatus }) @IsEnum(AppointmentStatus) status!: AppointmentStatus; }
```

- [ ] **Step 2: type-check + Commit** → `git commit -m "feat(appointments): DTOs"`

---

## Task 3: Service (anti double-booking + confirmation notif/SMS)

- [ ] **Step 1: Service**

```typescript
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { AppointmentStatus, NotificationType } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { SmsService } from '../common/sms/sms.service';
import { SmsLogService } from '../common/sms/sms-log.service';
import { BookDto, CreateSlotDto, CreateTypeDto } from './dto/appointments.dto';

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly sms: SmsService,
    private readonly smsLog: SmsLogService,
  ) {}

  listTypes(tenantId: string) { return this.prisma.appointmentType.findMany({ where: { tenantId, deletedAt: null, active: true } }); }
  createType(tenantId: string, dto: CreateTypeDto) { return this.prisma.appointmentType.create({ data: { id: createId(), tenantId, name: dto.name, durationMin: dto.durationMin } }); }

  createSlot(tenantId: string, dto: CreateSlotDto) {
    return this.prisma.appointmentSlot.create({ data: { id: createId(), tenantId, staffUserId: dto.staffUserId, startsAt: new Date(dto.startsAt), endsAt: new Date(dto.endsAt) } });
  }
  availableSlots(tenantId: string) {
    return this.prisma.appointmentSlot.findMany({ where: { tenantId, isBooked: false, startsAt: { gte: new Date() } }, orderBy: { startsAt: 'asc' } });
  }

  /** Réservation transactionnelle : marque le slot booké et crée le RDV. slotId @unique bloque le double-booking. */
  async book(tenantId: string, parentUserId: string, dto: BookDto) {
    return this.prisma.$transaction(async (tx) => {
      const slot = await tx.appointmentSlot.findFirst({ where: { id: dto.slotId, tenantId, isBooked: false } });
      if (!slot) throw new ConflictException('Slot not available');
      if (slot.startsAt < new Date()) throw new ConflictException('Slot in the past');
      await tx.appointmentSlot.update({ where: { id: slot.id }, data: { isBooked: true } });
      return tx.appointment.create({
        data: { id: createId(), tenantId, slotId: dto.slotId, typeId: dto.typeId, parentUserId, studentId: dto.studentId ?? null, status: AppointmentStatus.REQUESTED, note: dto.note ?? null },
      });
    });
  }

  async setStatus(tenantId: string, id: string, status: AppointmentStatus) {
    const appt = await this.prisma.appointment.findFirst({ where: { id, tenantId }, include: { slot: true } });
    if (!appt) throw new NotFoundException('Appointment not found');
    if (status === AppointmentStatus.CANCELLED) {
      await this.prisma.appointmentSlot.update({ where: { id: appt.slotId }, data: { isBooked: false } });
    }
    const updated = await this.prisma.appointment.update({ where: { id }, data: { status } });
    if (status === AppointmentStatus.CONFIRMED) await this.notifyConfirm(tenantId, appt.parentUserId, appt.slot.startsAt, id);
    return updated;
  }

  private async notifyConfirm(tenantId: string, parentUserId: string, startsAt: Date, apptId: string) {
    const parent = await this.prisma.user.findFirst({ where: { id: parentUserId }, select: { phone: true } });
    const when = startsAt.toLocaleString('fr-FR');
    const body = `Votre rendez-vous est confirmé pour le ${when}.`;
    await this.fanout.deliver({ tenantId, userId: parentUserId, type: NotificationType.APPOINTMENT, title: 'Rendez-vous confirmé', body, emailSubject: 'Rendez-vous confirmé', ctaLabel: 'Voir', ctaPath: '/appointments', data: { apptId } });
    const res = await this.sms.send(parent?.phone, body);
    await this.smsLog.record({ tenantId, to: parent?.phone, body, status: res.success ? 'SENT' : (res.skipped ? 'SKIPPED' : 'FAILED'), context: 'appointment_confirm', relatedId: apptId });
  }

  listForStaff(tenantId: string) {
    return this.prisma.appointment.findMany({ where: { tenantId }, include: { slot: true }, orderBy: { createdAt: 'desc' } });
  }
  listForParent(tenantId: string, parentUserId: string) {
    return this.prisma.appointment.findMany({ where: { tenantId, parentUserId }, include: { slot: true }, orderBy: { createdAt: 'desc' } });
  }
}
```

- [ ] **Step 2: type-check + Commit** → `git commit -m "feat(appointments): service (booking transactionnel + confirmation notif/SMS)"`

---

## Task 4: Controller + module

- [ ] **Step 1: Controller**

```typescript
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly service: AppointmentsService) {}
  @Get('types') @Roles(...all) types(@CurrentUser() u) { return this.service.listTypes(u.tenantId!); }
  @Post('types') @Roles(SCHOOL_ADMIN, STAFF) createType(@CurrentUser() u, @Body() dto: CreateTypeDto) { return this.service.createType(u.tenantId!, dto); }
  @Post('slots') @Roles(SCHOOL_ADMIN, STAFF, TEACHER) createSlot(@CurrentUser() u, @Body() dto: CreateSlotDto) { return this.service.createSlot(u.tenantId!, dto); }
  @Get('slots') @Roles(...all) slots(@CurrentUser() u) { return this.service.availableSlots(u.tenantId!); }
  @Post() @Roles(PARENT) book(@CurrentUser() u, @Body() dto: BookDto) { return this.service.book(u.tenantId!, u.id, dto); }
  @Patch(':id') @Roles(SCHOOL_ADMIN, STAFF, TEACHER) setStatus(@CurrentUser() u, @Param('id') id, @Body() dto: StatusDto) { return this.service.setStatus(u.tenantId!, id, dto.status); }
  @Get() @Roles(SCHOOL_ADMIN, STAFF, TEACHER) staffList(@CurrentUser() u) { return this.service.listForStaff(u.tenantId!); }
  @Get('mine') @Roles(PARENT) mine(@CurrentUser() u) { return this.service.listForParent(u.tenantId!, u.id); }
}
```
> Imports décorateurs comme dans les autres controllers ; déclarer `slots`/`types`/`mine` avant `:id`.

- [ ] **Step 2: Module + app.module + build + Commit** → `git commit -m "feat(appointments): controller + module"`

---

## Task 5: e2e

- [ ] **Step 1: Test**

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import { setupTwoTenants } from './helpers';
describe('Appointments (e2e)', () => {
  let A: any, B: any;
  beforeAll(async () => { ({ A, B } = await setupTwoTenants()); });
  it('parcours: créneau → réservation parent → confirmation', async () => {
    const type = await A.post('/appointments/types', { name: 'Réunion', durationMin: 20 });
    const slot = await A.post('/appointments/slots', { staffUserId: A.staffId, startsAt: '2026-09-01T09:00:00Z', endsAt: '2026-09-01T09:20:00Z' });
    const appt = await A.asParent().post('/appointments', { slotId: slot.body.id, typeId: type.body.id });
    expect(appt.status).toBe(201);
    const conf = await A.patch(`/appointments/${appt.body.id}`, { status: 'CONFIRMED' });
    expect(conf.body.status).toBe('CONFIRMED');
  });
  it('refuse le double-booking', async () => {
    const slot = await A.post('/appointments/slots', { staffUserId: A.staffId, startsAt: '2026-09-02T09:00:00Z', endsAt: '2026-09-02T09:20:00Z' });
    const t = (await A.post('/appointments/types', { name: 'X', durationMin: 10 })).body;
    await A.asParent().post('/appointments', { slotId: slot.body.id, typeId: t.id });
    const dup = await A.asParent().post('/appointments', { slotId: slot.body.id, typeId: t.id });
    expect(dup.status).toBe(409);
  });
  it('ISOLATION: B ne voit pas les RDV de A', async () => {
    const r = await B.get('/appointments');
    expect(r.body.length).toBe(0);
  });
});
```

- [ ] **Step 2: Vert + Commit** → `git commit -m "test(appointments): e2e parcours + double-booking + isolation"`

---

## Task 6: Web + Mobile

> **Skill `frontend-design` OBLIGATOIRE**.

- [ ] **Step 1: Web** `(app)/appointments/page.tsx` — agenda staff : créer des créneaux, voir les demandes, confirmer/annuler.
- [ ] **Step 2: Mobile** `parent/appointments.tsx` — créneaux dispo → réserver, voir statut, annuler ; `manage/appointments.tsx` — confirmer (staff).
- [ ] **Step 3: builds + Commit** → `git commit -m "feat(web+mobile): rendez-vous (agenda staff + reservation parent)"`

---

## Task 7: PR
- [ ] Push + `gh pr create --title "feat(appointments): G6 rendez-vous parents"` → CI verte → merge.

---

## Self-Review (effectuée)
**Couverture spec G6 :** 3 modèles (T1) ✓ · types/créneaux/réservation (T3) ✓ · anti double-booking `slotId @unique` + transaction (T1/T3/T5) ✓ · confirmation notif+SMS+SmsLog (T3) ✓ · annulation libère slot (T3) ✓ · rappel J-1 (à brancher sur un cron — voir note) · web agenda (T6) ✓ · mobile parent+staff (T6) ✓ · isolation e2e (T5) ✓.
**Placeholders :** aucun ; dépendance `SmsLogService` (G2) signalée.
**Types cohérents :** `AppointmentStatus`, `book(...)`, `setStatus(...)`, `NotificationType.APPOINTMENT` cohérents T1→T6. ✓
**Note rappel J-1 :** la spec mentionne un rappel J-1. Il nécessite un scheduler (cron NestJS `@nestjs/schedule`). À ajouter en Task complémentaire si un cron existe déjà dans le projet ; sinon hors périmètre MVP G6 (confirmation immédiate couverte). **Signalé, non silencieux.**
```
