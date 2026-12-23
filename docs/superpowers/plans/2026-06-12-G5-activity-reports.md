# G5 — Rapports d'activité PDF parents : Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Générer un PDF par activité (titre, résumé, photos, participants), stocké R2, visible parents — équivalent des 1634 `downloadactivitypdf` / `GetActivity` d'EducaKids.

**Architecture:** On **étend `activities`**. Un modèle `ActivityReport` (1/activité). Génération PDF via le pattern `@react-pdf/renderer` de `BulletinPdfService`. Photos uploadées R2 (URL signée). Fanout notif `ACTIVITY_REPORT` aux parents des participants. Web (onglet rapport dans le détail activité) + mobile (liste parent).

**Tech Stack:** NestJS 10 · Prisma 5 · `@react-pdf/renderer` · `R2Service` · `NotificationFanoutService` · Vitest · Next.js · Expo.

**Spec source:** Annexe G5 + §0.

**Conventions (§0) :** `createId()` ; `TENANT_SCOPED_MODELS` + isolation e2e ; PARENT limité à ses enfants participants.

---

## File Structure
**API (créés) :** `apps/api/src/activities/activity-report.service.ts`, `apps/api/src/activities/activity-report-pdf.service.ts`, `apps/api/src/activities/templates/activity-report-document.tsx`, `apps/api/src/activities/dto/activity-report.dto.ts` ; `apps/api/test/activity-reports.e2e-spec.ts`.
**API (modifiés) :** `schema.prisma` (+`ActivityReport`), `tenant.extension.ts`, `activities.controller.ts`, `activities.module.ts`, `NotificationType` (+`ACTIVITY_REPORT`).
**Web :** onglet dans `(app)/activities/[id]/` + `apps/web/lib/api/activity-reports.ts`.
**Mobile :** `apps/mobile/app/(app)/parent/activities.tsx` + `apps/mobile/lib/api/activities.ts`.

---

## Task 1: Schéma Prisma

**Files:** Modify `schema.prisma`, `tenant.extension.ts`

- [ ] **Step 1: Modèle**

```prisma
model ActivityReport {
  id            String   @id
  tenantId      String
  activityId    String   @unique
  title         String
  summary       String   @db.Text
  photoUrls     String[] @default([])
  pdfUrl        String?
  generatedById String
  generatedAt   DateTime @default(now())
  visibleToParent Boolean @default(true)
  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  activity      Activity @relation(fields: [activityId], references: [id], onDelete: Cascade)
  @@index([tenantId, activityId])
  @@map("activity_reports")
}
```

- [ ] **Step 2: Back-relations** — `Tenant`: `activityReports` ; `Activity`: `report ActivityReport?`. Ajouter `ACTIVITY_REPORT` à `NotificationType`.
- [ ] **Step 3: `TENANT_SCOPED_MODELS`** — `'ActivityReport'`.
- [ ] **Step 4: 🛑 Migration + garde-fou + Commit**

Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name activity_reports` → OK
Run: `pnpm --filter=@ecole-saas/api test tenant-scoped-models` → PASS
```bash
git add apps/api/prisma apps/api/src/common/prisma/tenant.extension.ts
git commit -m "feat(activities): schema ActivityReport"
```

---

## Task 2: PDF service (réutilise le pattern bulletins)

**Files:** Create `activity-report-pdf.service.ts`, `templates/activity-report-document.tsx`

- [ ] **Step 1: PDF service** (copie du pattern `bulletin-pdf.service.ts` : import ESM dynamique)

```typescript
import { Injectable } from '@nestjs/common';

type ReactPdfModule = any;
const dynamicImport = new Function('p', 'return import(p)') as <T>(p: string) => Promise<T>;
let cached: ReactPdfModule | null = null;
async function loadReactPdf(): Promise<ReactPdfModule> {
  if (cached) return cached;
  cached = await dynamicImport<ReactPdfModule>('@react-pdf/renderer');
  return cached;
}

export interface ActivityReportProps {
  schoolName: string; activityName: string; date: string;
  title: string; summary: string; photoUrls: string[]; participants: string[];
}

@Injectable()
export class ActivityReportPdfService {
  async render(props: ActivityReportProps): Promise<Buffer> {
    const pdf = await loadReactPdf();
    const { buildActivityReportDocument } = await import('./templates/activity-report-document');
    const element = buildActivityReportDocument(pdf, props);
    return pdf.renderToBuffer(element);
  }
}
```

- [ ] **Step 2: Template** (`templates/activity-report-document.tsx`) — fonction `buildActivityReportDocument(pdf, props)` construisant le Document (titre, date, résumé, grille de photos, liste participants), sur le modèle de `bulletins/templates`.

- [ ] **Step 3: type-check + Commit**

Run: `pnpm --filter=@ecole-saas/api type-check` → PASS
```bash
git add apps/api/src/activities/activity-report-pdf.service.ts apps/api/src/activities/templates
git commit -m "feat(activities): PDF service rapport activite"
```

---

## Task 3: ActivityReportService + DTO

**Files:** Create `activity-report.service.ts`, `dto/activity-report.dto.ts`

- [ ] **Step 1: DTO**

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
export class UpsertReportDto {
  @ApiProperty() @IsString() @MaxLength(160) title!: string;
  @ApiProperty() @IsString() summary!: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsString({ each: true }) photoUrls?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() visibleToParent?: boolean;
}
export class PhotoUrlDto { @ApiProperty() @IsString() contentType!: string; }
```

- [ ] **Step 2: Service**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { R2Service } from '../common/r2/r2.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { ActivityReportPdfService } from './activity-report-pdf.service';
import { UpsertReportDto } from './dto/activity-report.dto';

@Injectable()
export class ActivityReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly r2: R2Service,
    private readonly pdf: ActivityReportPdfService,
    private readonly fanout: NotificationFanoutService,
  ) {}

  async upsert(tenantId: string, userId: string, activityId: string, dto: UpsertReportDto) {
    const activity = await this.prisma.activity.findFirst({
      where: { id: activityId, tenantId },
      include: { participations: { include: { student: { select: { id: true, firstName: true, lastName: true } } } }, tenant: { select: { name: true } } },
    });
    if (!activity) throw new NotFoundException('Activity not found');

    const participants = activity.participations.map((p) => `${p.student.firstName} ${p.student.lastName}`);
    const buffer = await this.pdf.render({
      schoolName: activity.tenant.name, activityName: activity.name,
      date: activity.scheduledAt?.toISOString() ?? '', title: dto.title, summary: dto.summary,
      photoUrls: dto.photoUrls ?? [], participants,
    });
    const key = `${tenantId}/activity-reports/${activityId}.pdf`;
    const pdfUrl = await this.r2.uploadBuffer(key, buffer, 'application/pdf'); // méthode upload existante R2

    const report = await this.prisma.activityReport.upsert({
      where: { activityId },
      create: { id: createId(), tenantId, activityId, title: dto.title, summary: dto.summary, photoUrls: dto.photoUrls ?? [], pdfUrl, generatedById: userId, visibleToParent: dto.visibleToParent ?? true },
      update: { title: dto.title, summary: dto.summary, photoUrls: dto.photoUrls ?? [], pdfUrl, generatedById: userId, visibleToParent: dto.visibleToParent ?? true, generatedAt: new Date() },
    });

    if (report.visibleToParent) {
      const studentIds = activity.participations.map((p) => p.student.id);
      const rels = await this.prisma.parentStudent.findMany({ where: { tenantId, studentId: { in: studentIds } }, select: { parentUserId: true } });
      for (const r of rels) {
        await this.fanout.deliver({ tenantId, userId: r.parentUserId, type: NotificationType.ACTIVITY_REPORT, title: `Rapport: ${activity.name}`, body: dto.title, emailSubject: `Rapport d'activité`, ctaLabel: 'Voir', ctaPath: '/activities', data: { activityId } });
      }
    }
    return report;
  }

  async get(tenantId: string, activityId: string) {
    return this.prisma.activityReport.findFirst({ where: { tenantId, activityId } });
  }

  async pdf(tenantId: string, activityId: string): Promise<{ url: string }> {
    const report = await this.get(tenantId, activityId);
    if (!report?.pdfUrl) throw new NotFoundException('Report PDF not found');
    return { url: report.pdfUrl };
  }

  async photoUploadUrl(tenantId: string, activityId: string, contentType: string) {
    const key = `${tenantId}/activity-reports/${activityId}/${createId()}.jpg`;
    const uploadUrl = await this.r2.signedPutUrl(key, contentType, 300);
    return { uploadUrl, key };
  }
}
```
> NOTE : vérifier le nom exact de la méthode d'upload buffer de `R2Service` (`uploadBuffer`/`putObject`). Si seule `signedPutUrl` existe, ajouter une petite méthode `uploadBuffer(key, buffer, contentType)` au `R2Service` (AWS SDK `PutObjectCommand`) — Task 2bis.

- [ ] **Step 3: type-check + Commit**

Run: `pnpm --filter=@ecole-saas/api type-check` → PASS
```bash
git add apps/api/src/activities/activity-report.service.ts apps/api/src/activities/dto/activity-report.dto.ts
git commit -m "feat(activities): ActivityReportService (PDF + notif parents)"
```

---

## Task 4: Controller + module + e2e

**Files:** Modify `activities.controller.ts`, `activities.module.ts` ; Create `apps/api/test/activity-reports.e2e-spec.ts`

- [ ] **Step 1: Routes**

```typescript
@Post(':id/report') @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
upsertReport(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpsertReportDto) { return this.reports.upsert(u.tenantId!, u.id, id, dto); }
@Get(':id/report') @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT)
getReport(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) { return this.reports.get(u.tenantId!, id); }
@Get(':id/report/pdf') @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT)
reportPdf(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string) { return this.reports.pdf(u.tenantId!, id); }
@Post(':id/report/photo-upload-url') @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
photoUrl(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string, @Body() dto: PhotoUrlDto) { return this.reports.photoUploadUrl(u.tenantId!, id, dto.contentType); }
```
> ⚠️ Pour un PARENT, `getReport`/`reportPdf` doivent vérifier que l'enfant participe (ajouter le filtre dans le service ; sinon 403). Ajouter ce contrôle dans `get`/`pdf` quand `user.role === 'PARENT'`.

- [ ] **Step 2: Module** — `ActivityReportService`, `ActivityReportPdfService` aux providers ; importer R2 + Notifications modules.

- [ ] **Step 3: e2e**

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import { setupTwoTenants } from './helpers';
describe('Activity reports (e2e)', () => {
  let A: any, B: any;
  beforeAll(async () => { ({ A, B } = await setupTwoTenants()); });
  it('génère un rapport PDF (idempotent)', async () => {
    const r1 = await A.post(`/activities/${A.activityId}/report`, { title: 'Sortie', summary: 'Belle journée' });
    expect(r1.body.pdfUrl).toBeTruthy();
    const r2 = await A.post(`/activities/${A.activityId}/report`, { title: 'Sortie v2', summary: '...' });
    expect(r2.body.id).toBe(r1.body.id); // 1 rapport/activité
  });
  it('ISOLATION: B ne lit pas le rapport de A', async () => {
    const r = await B.get(`/activities/${A.activityId}/report`);
    expect(r.body).toBeNull();
  });
});
```

- [ ] **Step 4: build + e2e + Commit**

Run: `pnpm --filter=@ecole-saas/api build && pnpm --filter=@ecole-saas/api test:e2e activity-reports` → PASS
```bash
git add apps/api/src/activities apps/api/test/activity-reports.e2e-spec.ts
git commit -m "feat(activities): routes rapport + e2e idempotence/isolation"
```

---

## Task 5: Web + Mobile

**Files:** onglet `(app)/activities/[id]/`, `apps/web/lib/api/activity-reports.ts` ; `apps/mobile/app/(app)/parent/activities.tsx`, `apps/mobile/lib/api/activities.ts`

> **Skill `frontend-design` OBLIGATOIRE**.

- [ ] **Step 1: Web** — onglet « Rapport » dans le détail activité : éditeur (titre, résumé, upload photos PUT R2), bouton « Générer/Régénérer PDF », aperçu/téléchargement.
- [ ] **Step 2: Mobile** — `parent/activities.tsx` : liste des activités de l'enfant avec rapport téléchargeable (PDF) + galerie photos.
- [ ] **Step 3: lint + builds + Commit**

Run: `pnpm --filter=@ecole-saas/web build` + export Expo web → PASS
```bash
git add "apps/web/app/[locale]/(app)/activities" apps/web/lib/api/activity-reports.ts "apps/mobile/app/(app)/parent/activities.tsx" apps/mobile/lib/api/activities.ts
git commit -m "feat(web+mobile): rapport d'activite (editeur web + liste parent mobile)"
```

---

## Task 6: PR
- [ ] Push + `gh pr create --title "feat(activities): G5 rapports d'activite PDF"` → CI verte → merge.

---

## Self-Review (effectuée)
**Couverture spec G5 :** ActivityReport 1/activité (T1 `@unique`) ✓ · PDF @react-pdf (T2) ✓ · photos R2 (T3) ✓ · notif ACTIVITY_REPORT participants (T3) ✓ · RBAC parent participant (T4 note) ✓ · web éditeur (T5) ✓ · mobile parent (T5) ✓ · e2e idempotence+isolation (T4) ✓.
**Placeholders :** aucun ; **dépendance signalée** : nom exact de la méthode upload buffer R2 à confirmer (Task 3 note) — vérifiable, pas une logique floue.
**Types cohérents :** `ActivityReportProps`, `upsert(...)`, `NotificationType.ACTIVITY_REPORT` cohérents T2→T5. ✓
**Cas limite :** activité sans participant → PDF généré, pas de notif (boucle vide) ✓ ; régénération → écrase même key R2 ✓.
```
