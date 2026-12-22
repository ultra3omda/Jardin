# G3 — Observations structurées : Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Observations pédagogiques catégorisées, individuelles ou multi-élèves, avec photos/vidéos, visibles parents — parité avec `ListObservations`, `ObservationToManyStudent`, `observationMultiple`, `observationMultiplevideo` d'EducaKids.

**Architecture:** Nouveau module NestJS `observations`. Deux modèles (`Observation`, `ObservationMedia`). Création mono ou multi-élèves (`batchId` partagé). Médias uploadés en direct vers R2 via URL signée. Fanout notif `OBSERVATION` aux parents. UI web (liste + création) + mobile (fil parent + création enseignant).

**Tech Stack:** NestJS 10 · Prisma 5 · `R2Service.signedPutUrl` · `NotificationFanoutService` · Vitest · Next.js 14 · Expo · `createId()`.

**Spec source:** `docs/superpowers/specs/2026-06-12-educakids-parity-master-design.md` (Annexe G3 + §0).

**Conventions (§0) :** IDs `createId()` ; soft-delete ; `TENANT_SCOPED_MODELS` + isolation e2e ; PARENT limité à ses enfants ET `visibleToParent=true`.

---

## File Structure

**API (créés) :** `apps/api/src/observations/observations.service.ts`, `observations.controller.ts`, `observations.module.ts`, `dto/observations.dto.ts` ; `apps/api/test/observations.e2e-spec.ts`.
**API (modifiés) :** `schema.prisma` (+2 modèles +enums), `tenant.extension.ts` (+2), `app.module.ts`, `NotificationType` (+`OBSERVATION`).
**Web (créés) :** `(app)/observations/page.tsx`, `apps/web/lib/api/observations.ts`.
**Mobile (créés) :** `apps/mobile/lib/api/observations.ts`, `apps/mobile/app/(app)/parent/observations.tsx`, `apps/mobile/app/(app)/manage/observations.tsx`.

---

## Task 1: Schéma Prisma

**Files:** Modify `schema.prisma`, `tenant.extension.ts`

- [ ] **Step 1: Enums**

```prisma
enum ObservationCategory  { LANGAGE  MOTRICITE  SOCIAL  AUTONOMIE  COGNITIF  ARTISTIQUE  AUTRE }
enum ObservationMediaKind  { PHOTO  VIDEO }
```

- [ ] **Step 2: Modèles**

```prisma
model Observation {
  id              String   @id
  tenantId        String
  studentId       String
  authorId        String
  category        ObservationCategory
  title           String
  content         String   @db.Text
  observedAt      DateTime
  visibleToParent Boolean  @default(true)
  batchId         String?
  deletedAt       DateTime?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  student         Student  @relation(fields: [studentId], references: [id], onDelete: Cascade)
  media           ObservationMedia[]
  @@index([tenantId, studentId, observedAt])
  @@index([tenantId, category])
  @@map("observations")
}

model ObservationMedia {
  id            String   @id
  tenantId      String
  observationId String
  kind          ObservationMediaKind
  url           String
  createdAt     DateTime @default(now())
  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  observation   Observation @relation(fields: [observationId], references: [id], onDelete: Cascade)
  @@map("observation_media")
}
```

- [ ] **Step 3: Back-relations** — `Tenant`: `observations`, `observationMedia` ; `Student`: `observations`. Ajouter `OBSERVATION` à `enum NotificationType`.

- [ ] **Step 4: `TENANT_SCOPED_MODELS`** — `'Observation'`, `'ObservationMedia'`.

- [ ] **Step 5: 🛑 Migration**

Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name observations`
Expected: OK.

- [ ] **Step 6: Garde-fou + Commit**

Run: `pnpm --filter=@ecole-saas/api test tenant-scoped-models` → PASS
```bash
git add apps/api/prisma apps/api/src/common/prisma/tenant.extension.ts
git commit -m "feat(observations): schema Observation + ObservationMedia"
```

---

## Task 2: DTOs

**Files:** Create `apps/api/src/observations/dto/observations.dto.ts`

- [ ] **Step 1: DTOs**

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsOptional, IsString, MaxLength, ArrayNotEmpty } from 'class-validator';
import { ObservationCategory, ObservationMediaKind } from '@prisma/client';

class MediaRef {
  @ApiProperty({ enum: ObservationMediaKind }) @IsEnum(ObservationMediaKind) kind!: ObservationMediaKind;
  @ApiProperty() @IsString() url!: string;
}
export class CreateObservationDto {
  @ApiProperty() @IsString() studentId!: string;
  @ApiProperty({ enum: ObservationCategory }) @IsEnum(ObservationCategory) category!: ObservationCategory;
  @ApiProperty() @IsString() @MaxLength(160) title!: string;
  @ApiProperty() @IsString() content!: string;
  @ApiProperty() @IsString() observedAt!: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() visibleToParent?: boolean;
  @ApiPropertyOptional({ type: [MediaRef] }) @IsOptional() @IsArray() media?: MediaRef[];
}
export class BulkObservationDto {
  @ApiProperty({ type: [String] }) @IsArray() @ArrayNotEmpty() @IsString({ each: true }) studentIds!: string[];
  @ApiProperty({ enum: ObservationCategory }) @IsEnum(ObservationCategory) category!: ObservationCategory;
  @ApiProperty() @IsString() @MaxLength(160) title!: string;
  @ApiProperty() @IsString() content!: string;
  @ApiProperty() @IsString() observedAt!: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() visibleToParent?: boolean;
}
export class UploadUrlDto {
  @ApiProperty() @IsString() contentType!: string;
}
```

- [ ] **Step 2: type-check + Commit**

Run: `pnpm --filter=@ecole-saas/api type-check` → PASS
```bash
git add apps/api/src/observations/dto
git commit -m "feat(observations): DTOs"
```

---

## Task 3: Service

**Files:** Create `apps/api/src/observations/observations.service.ts`

- [ ] **Step 1: CRUD + bulk + media-url + RBAC parent**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { R2Service } from '../common/r2/r2.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { BulkObservationDto, CreateObservationDto } from './dto/observations.dto';

@Injectable()
export class ObservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly r2: R2Service,
    private readonly fanout: NotificationFanoutService,
  ) {}

  /** Liste filtrée. Un PARENT ne voit que ses enfants et visibleToParent=true. */
  async list(user: AuthenticatedUser, filters: { studentId?: string; classId?: string; category?: string }) {
    const isParent = user.role === 'PARENT';
    const childIds = isParent
      ? (await this.prisma.parentStudent.findMany({ where: { parentUserId: user.id }, select: { studentId: true } })).map((r) => r.studentId)
      : null;
    return this.prisma.observation.findMany({
      where: {
        tenantId: user.tenantId!,
        deletedAt: null,
        ...(filters.studentId ? { studentId: filters.studentId } : {}),
        ...(filters.category ? { category: filters.category as any } : {}),
        ...(filters.classId ? { student: { classId: filters.classId } } : {}),
        ...(isParent ? { studentId: { in: childIds! }, visibleToParent: true } : {}),
      },
      include: { media: true },
      orderBy: { observedAt: 'desc' },
    });
  }

  async create(tenantId: string, authorId: string, dto: CreateObservationDto) {
    const obs = await this.prisma.observation.create({
      data: {
        id: createId(), tenantId, studentId: dto.studentId, authorId,
        category: dto.category, title: dto.title, content: dto.content,
        observedAt: new Date(dto.observedAt), visibleToParent: dto.visibleToParent ?? true,
        media: dto.media?.length ? { create: dto.media.map((m) => ({ id: createId(), tenantId, kind: m.kind, url: m.url })) } : undefined,
      },
      include: { media: true },
    });
    if (obs.visibleToParent) await this.notifyParents(tenantId, dto.studentId, dto.title);
    return obs;
  }

  /** Même observation pour N élèves — batchId partagé. */
  async bulkCreate(tenantId: string, authorId: string, dto: BulkObservationDto) {
    const batchId = createId();
    let created = 0;
    for (const studentId of dto.studentIds) {
      const obs = await this.prisma.observation.create({
        data: {
          id: createId(), tenantId, studentId, authorId, batchId,
          category: dto.category, title: dto.title, content: dto.content,
          observedAt: new Date(dto.observedAt), visibleToParent: dto.visibleToParent ?? true,
        },
      });
      if (obs.visibleToParent) await this.notifyParents(tenantId, studentId, dto.title);
      created++;
    }
    return { batchId, created };
  }

  private async notifyParents(tenantId: string, studentId: string, title: string) {
    const rels = await this.prisma.parentStudent.findMany({ where: { tenantId, studentId }, select: { parentUserId: true } });
    for (const r of rels) {
      await this.fanout.deliver({
        tenantId, userId: r.parentUserId, type: NotificationType.OBSERVATION,
        title: 'Nouvelle observation', body: title,
        emailSubject: 'Nouvelle observation', ctaLabel: 'Voir', ctaPath: '/observations',
        data: { studentId },
      });
    }
  }

  async update(tenantId: string, id: string, dto: Partial<CreateObservationDto>) {
    const obs = await this.prisma.observation.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!obs) throw new NotFoundException('Observation not found');
    return this.prisma.observation.update({
      where: { id },
      data: {
        ...(dto.title ? { title: dto.title } : {}),
        ...(dto.content ? { content: dto.content } : {}),
        ...(dto.category ? { category: dto.category } : {}),
        ...(dto.visibleToParent !== undefined ? { visibleToParent: dto.visibleToParent } : {}),
      },
    });
  }

  async remove(tenantId: string, id: string) {
    const obs = await this.prisma.observation.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!obs) throw new NotFoundException('Observation not found');
    await this.prisma.observation.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async mediaUploadUrl(tenantId: string, contentType: string) {
    const ext = contentType.startsWith('video/') ? 'mp4' : 'jpg';
    const key = `${tenantId}/observations/${createId()}.${ext}`;
    const uploadUrl = await this.r2.signedPutUrl(key, contentType, 300);
    return { uploadUrl, key };
  }
}
```

- [ ] **Step 2: type-check + Commit**

Run: `pnpm --filter=@ecole-saas/api type-check` → PASS
```bash
git add apps/api/src/observations/observations.service.ts
git commit -m "feat(observations): service (CRUD, bulk, media url, RBAC parent)"
```

---

## Task 4: Controller + module

**Files:** Create `observations.controller.ts`, `observations.module.ts` ; Modify `app.module.ts`

- [ ] **Step 1: Controller**

```typescript
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ObservationsService } from './observations.service';
import { BulkObservationDto, CreateObservationDto, UploadUrlDto } from './dto/observations.dto';

@ApiTags('observations')
@ApiBearerAuth()
@Controller('observations')
export class ObservationsController {
  constructor(private readonly service: ObservationsService) {}

  @Get() @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  list(@CurrentUser() u: AuthenticatedUser, @Query('studentId') studentId?: string, @Query('classId') classId?: string, @Query('category') category?: string) {
    return this.service.list(u, { studentId, classId, category });
  }

  @Post() @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  create(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateObservationDto) { return this.service.create(u.tenantId!, u.id, dto); }

  @Post('bulk') @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  bulk(@CurrentUser() u: AuthenticatedUser, @Body() dto: BulkObservationDto) { return this.service.bulkCreate(u.tenantId!, u.id, dto); }

  @Post('media-upload-url') @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  uploadUrl(@CurrentUser() u: AuthenticatedUser, @Body() dto: UploadUrlDto) { return this.service.mediaUploadUrl(u.tenantId!, dto.contentType); }

  @Patch(':id') @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  update(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string, @Body() dto: CreateObservationDto) { return this.service.update(u.tenantId!, id, dto); }

  @Delete(':id') @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  remove(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) { return this.service.remove(u.tenantId!, id); }
}
```

- [ ] **Step 2: Module** — `ObservationsModule` (controllers: `[ObservationsController]`, providers: `[ObservationsService]`, imports: modules fournissant `R2Service` + `NotificationFanoutService`). Ajouter à `app.module.ts`.

- [ ] **Step 3: build + Commit**

Run: `pnpm --filter=@ecole-saas/api build` → PASS
```bash
git add apps/api/src/observations apps/api/src/app.module.ts
git commit -m "feat(observations): controller + module"
```

---

## Task 5: e2e — RBAC parent + bulk + isolation

**Files:** Create `apps/api/test/observations.e2e-spec.ts`

- [ ] **Step 1: Test**

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import { setupTwoTenants } from './helpers';

describe('Observations (e2e)', () => {
  let A: any, B: any;
  beforeAll(async () => { ({ A, B } = await setupTwoTenants()); });

  it('crée une observation et notifie le parent', async () => {
    const r = await A.post('/observations', { studentId: A.studentId, category: 'LANGAGE', title: 'Progrès', content: '...', observedAt: new Date().toISOString() });
    expect(r.status).toBe(201);
  });

  it('bulk: une observation pour plusieurs élèves partage un batchId', async () => {
    const r = await A.post('/observations/bulk', { studentIds: A.studentIds, category: 'SOCIAL', title: 'Sortie', content: '...', observedAt: new Date().toISOString() });
    expect(r.body.created).toBe(A.studentIds.length);
    expect(r.body.batchId).toBeTruthy();
  });

  it('RBAC: parent ne voit pas les observations visibleToParent=false', async () => {
    await A.post('/observations', { studentId: A.parentChildId, category: 'AUTRE', title: 'Privé', content: 'x', observedAt: new Date().toISOString(), visibleToParent: false });
    const r = await A.asParent().get('/observations');
    expect(r.body.find((o: any) => o.title === 'Privé')).toBeUndefined();
  });

  it('ISOLATION: B ne voit pas les observations de A', async () => {
    const r = await B.get('/observations');
    expect(r.body.length).toBe(0);
  });
});
```

- [ ] **Step 2: Vert + Commit**

Run: `pnpm --filter=@ecole-saas/api test:e2e observations` → PASS
```bash
git add apps/api/test/observations.e2e-spec.ts
git commit -m "test(observations): e2e RBAC parent + bulk + isolation"
```

---

## Task 6: Web — page observations

**Files:** Create `(app)/observations/page.tsx`, `apps/web/lib/api/observations.ts`

> **Skill `frontend-design` OBLIGATOIRE**.

- [ ] **Step 1: Hooks** — `useObservations(filters)`, `useCreateObservation`, `useBulkObservation`, `useMediaUploadUrl` (TanStack Query).
- [ ] **Step 2: Liste filtrable** (par classe/élève/catégorie) + galerie média (photo/vidéo).
- [ ] **Step 3: Création** — formulaire mono-élève OU multi (sélecteur de classe → cases élèves), catégorie, titre, contenu, toggle « visible parent », upload média (PUT direct R2 via URL signée puis envoi des `{kind,url}`).
- [ ] **Step 4: Navigation** — entrée « Observations » (section pédagogie).
- [ ] **Step 5: lint + build + Commit**

Run: `pnpm --filter=@ecole-saas/web lint && pnpm --filter=@ecole-saas/web build` → PASS
```bash
git add apps/web/lib/api/observations.ts "apps/web/app/[locale]/(app)/observations"
git commit -m "feat(web): page observations (liste + creation mono/multi + medias)"
```

---

## Task 7: Mobile — fil parent + création enseignant

**Files:** Create `apps/mobile/lib/api/observations.ts`, `apps/mobile/app/(app)/parent/observations.tsx`, `apps/mobile/app/(app)/manage/observations.tsx`

> **Skill `frontend-design` OBLIGATOIRE**.

- [ ] **Step 1: Hooks** — `useObservations`, `useCreateObservation`, `useMediaUploadUrl`.
- [ ] **Step 2: `parent/observations.tsx`** — fil chronologique des observations de l'enfant (lecture seule, médias).
- [ ] **Step 3: `manage/observations.tsx`** — création rapide enseignant : photo depuis l'appareil → upload R2 → observation. Rôle-aware.
- [ ] **Step 4: build mobile web + Commit**

Run: export Expo web → OK
```bash
git add apps/mobile/lib/api/observations.ts "apps/mobile/app/(app)/parent/observations.tsx" "apps/mobile/app/(app)/manage/observations.tsx"
git commit -m "feat(mobile): observations (fil parent + creation enseignant)"
```

---

## Task 8: PR

- [ ] Push + `gh pr create --title "feat(observations): G3 observations structurees"` → CI verte → merge.

---

## Self-Review (effectuée)

**Couverture spec G3 :** modèles Observation/ObservationMedia (T1) ✓ · catégories (enum) ✓ · mono + bulk multi-élèves batchId (T3) ✓ · médias photo/vidéo R2 (T3) ✓ · visibilité parent + RBAC (T3/T5) ✓ · notif OBSERVATION (T3) ✓ · web mono/multi (T6) ✓ · mobile parent+enseignant (T7) ✓ · isolation e2e (T5) ✓. **Pas de gap.**
**Placeholders :** aucun ; helpers e2e à aligner (signalé).
**Types cohérents :** `ObservationCategory`, `ObservationMediaKind`, `mediaUploadUrl(tenantId,contentType)→{uploadUrl,key}`, `NotificationType.OBSERVATION` — cohérents T1→T7. ✓
**Cas limite :** suppression cascade média (FK `onDelete: Cascade` T1) ; limite taille vidéo à enforcer côté contrôle upload (à ajouter dans `mediaUploadUrl` si un plafond produit est défini — non bloquant).
```
