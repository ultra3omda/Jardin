# G8 — Circulaires PDF + calendrier scolaire : Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Circulaires officielles téléchargeables (PDF joint) via les annonces existantes, et calendrier scolaire (vacances, jours fériés, événements) — parité avec `circulaire`, `telechargercirculaire`, `news`, `vacaances`.

**Architecture:** On **étend `announcements`** (champs `attachmentUrl` + `kind`) et on ajoute un modèle `SchoolCalendarEvent`. Pièces jointes PDF uploadées R2 (URL signée). Web (annonces enrichies + vue calendrier) + mobile (circulaires + calendrier parent).

**Tech Stack:** NestJS 10 · Prisma 5 · `R2Service.signedPutUrl` · Vitest · Next.js · Expo · `createId()`.

**Spec source:** Annexe G8 + §0.

**Conventions (§0) :** `createId()` ; soft-delete ; `TENANT_SCOPED_MODELS` + isolation e2e.

---

## File Structure
**API (créés) :** `apps/api/src/announcements/calendar.service.ts`, `dto/calendar.dto.ts` ; `apps/api/test/calendar.e2e-spec.ts`.
**API (modifiés) :** `schema.prisma` (+`SchoolCalendarEvent` +enum +`Announcement.attachmentUrl`/`kind`), `tenant.extension.ts` (+1), `announcements.controller.ts`, `announcements.service.ts`, `announcements.module.ts`.
**Web :** `(app)/calendar/page.tsx`, enrichir `(app)/announcements/` + hooks.
**Mobile :** `apps/mobile/app/(app)/parent/calendar.tsx` + enrichir `parent/announcements`.

---

## Task 1: Schéma

- [ ] **Step 1: Enum + modèle + champs Announcement**

```prisma
enum CalendarEventType   { VACATION  HOLIDAY  EVENT  EXAM  MEETING }
enum AnnouncementKind    { NEWS  CIRCULAIRE }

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
Ajouter au modèle `Announcement` : `attachmentUrl String?` et `kind AnnouncementKind @default(NEWS)`.

- [ ] **Step 2: Back-relation** `Tenant`: `calendarEvents`. `TENANT_SCOPED_MODELS` += `'SchoolCalendarEvent'`.
- [ ] **Step 3: 🛑 Migration + garde-fou + Commit**

Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name calendar_circulars` → OK ; `... test tenant-scoped-models` → PASS
```bash
git add apps/api/prisma apps/api/src/common/prisma/tenant.extension.ts
git commit -m "feat(announcements): schema calendrier + circulaires (attachment/kind)"
```

---

## Task 2: DTO + CalendarService

- [ ] **Step 1: DTO**

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { CalendarEventType } from '@prisma/client';
export class CreateEventDto {
  @ApiProperty() @IsString() @MaxLength(160) title!: string;
  @ApiProperty({ enum: CalendarEventType }) @IsEnum(CalendarEventType) type!: CalendarEventType;
  @ApiProperty() @IsString() startDate!: string;
  @ApiProperty() @IsString() endDate!: string;
  @ApiProperty() @IsString() schoolYear!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
export class AttachmentUrlDto { @ApiProperty() @IsString() contentType!: string; }
```

- [ ] **Step 2: Service (avec validation endDate >= startDate)**

```typescript
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { PrismaService } from '../common/prisma/prisma.service';
import { R2Service } from '../common/r2/r2.service';
import { CreateEventDto } from './dto/calendar.dto';

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService, private readonly r2: R2Service) {}

  list(tenantId: string, schoolYear?: string) {
    return this.prisma.schoolCalendarEvent.findMany({
      where: { tenantId, deletedAt: null, ...(schoolYear ? { schoolYear } : {}) },
      orderBy: { startDate: 'asc' },
    });
  }
  create(tenantId: string, dto: CreateEventDto) {
    const start = new Date(dto.startDate); const end = new Date(dto.endDate);
    if (end < start) throw new BadRequestException('endDate must be >= startDate');
    return this.prisma.schoolCalendarEvent.create({
      data: { id: createId(), tenantId, title: dto.title, type: dto.type, startDate: start, endDate: end, schoolYear: dto.schoolYear, notes: dto.notes ?? null },
    });
  }
  async remove(tenantId: string, id: string) {
    const e = await this.prisma.schoolCalendarEvent.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!e) throw new NotFoundException('Event not found');
    await this.prisma.schoolCalendarEvent.update({ where: { id }, data: { deletedAt: new Date() } });
  }
  async attachmentUploadUrl(tenantId: string, contentType: string) {
    const key = `${tenantId}/circulars/${createId()}.pdf`;
    const uploadUrl = await this.r2.signedPutUrl(key, contentType, 300);
    return { uploadUrl, key };
  }
}
```

- [ ] **Step 3: type-check + Commit** → `git commit -m "feat(announcements): CalendarService + DTO"`

---

## Task 3: Controller (étendre announcements) + module

- [ ] **Step 1: Routes calendrier + attachment**

```typescript
@Get('calendar') @Roles(...all)
calendar(@CurrentUser() u: AuthenticatedUser, @Query('schoolYear') schoolYear?: string) { return this.calendarService.list(u.tenantId!, schoolYear); }
@Post('calendar') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
createEvent(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateEventDto) { return this.calendarService.create(u.tenantId!, dto); }
@Delete('calendar/:id') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
removeEvent(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) { return this.calendarService.remove(u.tenantId!, id); }
@Post('attachment-upload-url') @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
attachmentUrl(@CurrentUser() u: AuthenticatedUser, @Body() dto: AttachmentUrlDto) { return this.calendarService.attachmentUploadUrl(u.tenantId!, dto.contentType); }
```
> Le `CreateAnnouncementDto` existant reçoit deux champs optionnels : `attachmentUrl?: string`, `kind?: AnnouncementKind`. Les propager dans `AnnouncementsService.create`.

- [ ] **Step 2: Module** — `CalendarService` aux providers, importer R2. build.
- [ ] **Step 3: Commit** → `git commit -m "feat(announcements): routes calendrier + circulaires PDF"`

---

## Task 4: e2e

- [ ] **Step 1: Test**

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import { setupTwoTenants } from './helpers';
describe('Calendar & circulars (e2e)', () => {
  let A: any, B: any;
  beforeAll(async () => { ({ A, B } = await setupTwoTenants()); });
  it('crée un événement calendrier', async () => {
    const r = await A.post('/announcements/calendar', { title: 'Vacances', type: 'VACATION', startDate: '2026-12-20', endDate: '2027-01-05', schoolYear: '2026-2027' });
    expect(r.status).toBe(201);
  });
  it('rejette endDate < startDate', async () => {
    const r = await A.post('/announcements/calendar', { title: 'X', type: 'EVENT', startDate: '2026-12-20', endDate: '2026-12-10', schoolYear: '2026-2027' });
    expect(r.status).toBe(400);
  });
  it('crée une circulaire avec PDF joint', async () => {
    const r = await A.post('/announcements', { title: 'Circulaire 1', body: '...', audience: 'PARENTS', kind: 'CIRCULAIRE', attachmentUrl: 'https://r2/x.pdf' });
    expect(r.body.kind).toBe('CIRCULAIRE');
  });
  it('ISOLATION: B ne voit pas le calendrier de A', async () => {
    const r = await B.get('/announcements/calendar');
    expect(r.body.length).toBe(0);
  });
});
```

- [ ] **Step 2: Vert + Commit** → `git commit -m "test(announcements): e2e calendrier + circulaires + isolation"`

---

## Task 5: Web + Mobile

> **Skill `frontend-design` OBLIGATOIRE**.

- [ ] **Step 1: Web** `(app)/calendar/page.tsx` — vue calendrier annuel (vacances/fériés/événements, couleurs par type) + CRUD ; enrichir `(app)/announcements/` (type circulaire + upload PDF).
- [ ] **Step 2: Mobile** `parent/calendar.tsx` — calendrier consultable ; `parent/announcements` — circulaires téléchargeables.
- [ ] **Step 3: builds + Commit** → `git commit -m "feat(web+mobile): calendrier scolaire + circulaires PDF"`

---

## Task 6: PR
- [ ] Push + `gh pr create --title "feat(announcements): G8 circulaires + calendrier"` → CI verte → merge.

---

## Self-Review (effectuée)
**Couverture spec G8 :** SchoolCalendarEvent (T1) ✓ · `Announcement.attachmentUrl`/`kind` (T1) ✓ · upload PDF R2 (T2) ✓ · CRUD calendrier (T2/T3) ✓ · validation endDate>=startDate (T2/T4) ✓ · web calendrier+circulaires (T5) ✓ · mobile parent (T5) ✓ · isolation e2e (T4) ✓.
**Placeholders :** aucun.
**Types cohérents :** `CalendarEventType`, `AnnouncementKind`, `create(...)`, `attachmentUploadUrl(...)` cohérents T1→T5. ✓
**Cas limite :** chevauchement vacances/événements → autorisé (pas de contrainte d'unicité) ✓ ; `endDate < startDate` → 400 ✓.
```
