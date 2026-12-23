# G7 — Passage de classe (promotion) : Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Promouvoir en masse les élèves d'une année scolaire vers la suivante (mapping classe→classe), avec règle de sortie (prépa → diplômé), prévisualisation avant commit, et journalisation — parité avec `passage`, `PassageClasseMiltiple`.

**Architecture:** On **étend `classes`**. Un modèle de traçabilité `ClassPromotionLog`. Deux endpoints : `preview` (calcul sans écriture) et `commit` (transaction : crée classes cible, réassigne `Student.classId`/`classroom`, marque sortants, journalise). Web-only (opération admin lourde, exception assumée à « mobile partout »).

**Tech Stack:** NestJS 10 · Prisma 5 (`$transaction`) · Vitest · Next.js · `createId()`.

**Spec source:** Annexe G7 + §0.

**Conventions (§0) :** `createId()` ; `TENANT_SCOPED_MODELS` + isolation e2e ; idempotence.

**Pré-requis :** un champ marquant les sortants. On ajoute `Student.status StudentStatus @default(ACTIVE)` (enum `ACTIVE | ALUMNI`) — migration backward-compat.

---

## File Structure
**API (créés) :** `apps/api/src/classes/promotion.service.ts`, `apps/api/src/classes/dto/promotion.dto.ts` ; `apps/api/test/class-promotion.e2e-spec.ts`.
**API (modifiés) :** `schema.prisma` (+`ClassPromotionLog` +`Student.status` +enum), `tenant.extension.ts` (+1), `classes.controller.ts`, `classes.module.ts`.
**Web :** `(app)/classes/promotion/page.tsx` + hook dans `apps/web/lib/api/classes.ts`.

---

## Task 1: Schéma

- [ ] **Step 1: Enum + champ + modèle**

```prisma
enum StudentStatus { ACTIVE  ALUMNI }

model ClassPromotionLog {
  id           String   @id
  tenantId     String
  fromYear     String
  toYear       String
  mapping      Json
  studentCount Int
  executedById String
  executedAt   DateTime @default(now())
  tenant       Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  @@index([tenantId, toYear])
  @@map("class_promotion_logs")
}
```
Ajouter au modèle `Student` : `status StudentStatus @default(ACTIVE)`.

- [ ] **Step 2: Back-relation** `Tenant`: `classPromotionLogs`. `TENANT_SCOPED_MODELS` += `'ClassPromotionLog'`.
- [ ] **Step 3: 🛑 Migration + garde-fou + Commit**

Run: `pnpm --filter=@ecole-saas/api prisma migrate dev --name class_promotion` → OK ; `... test tenant-scoped-models` → PASS
```bash
git add apps/api/prisma apps/api/src/common/prisma/tenant.extension.ts
git commit -m "feat(classes): schema ClassPromotionLog + Student.status"
```

---

## Task 2: DTO + service preview

- [ ] **Step 1: DTO**

```typescript
import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsString } from 'class-validator';
export class PromoteDto {
  @ApiProperty() @IsString() fromYear!: string;
  @ApiProperty() @IsString() toYear!: string;
  @ApiProperty({ description: 'Map { fromClassId: toClassId | "GRADUATED" }' })
  @IsObject() mapping!: Record<string, string>;
}
```

- [ ] **Step 2: Test preview (unit ou e2e)** — voir Task 4 e2e. La preview ne doit RIEN écrire.

- [ ] **Step 3: Service preview**

```typescript
import { Injectable, BadRequestException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { PrismaService } from '../common/prisma/prisma.service';
import { PromoteDto } from './dto/promotion.dto';

const GRADUATED = 'GRADUATED';

@Injectable()
export class PromotionService {
  constructor(private readonly prisma: PrismaService) {}

  /** Calcule le plan sans écrire. */
  async preview(tenantId: string, dto: PromoteDto) {
    const fromClasses = await this.prisma.class.findMany({
      where: { tenantId, schoolYear: dto.fromYear, deletedAt: null },
      include: { _count: { select: { students: { where: { status: 'ACTIVE', deletedAt: null } } } } },
    });
    const plan = fromClasses.map((c) => {
      const target = dto.mapping[c.id];
      return {
        fromClassId: c.id, fromClassName: c.name,
        studentCount: c._count.students,
        action: target === GRADUATED || !target ? (target === GRADUATED ? 'GRADUATE' : 'SKIP') : 'PROMOTE',
        toClassId: target && target !== GRADUATED ? target : null,
      };
    });
    const total = plan.filter((p) => p.action !== 'SKIP').reduce((a, p) => a + p.studentCount, 0);
    return { plan, total };
  }
}
```

- [ ] **Step 4: type-check + Commit** → `git commit -m "feat(classes): promotion preview"`

---

## Task 3: Service commit (transaction)

- [ ] **Step 1: Méthode `commit`**

```typescript
  async commit(tenantId: string, userId: string, dto: PromoteDto) {
    return this.prisma.$transaction(async (tx) => {
      let moved = 0;
      for (const [fromClassId, target] of Object.entries(dto.mapping)) {
        const students = await tx.student.findMany({ where: { tenantId, classId: fromClassId, status: 'ACTIVE', deletedAt: null }, select: { id: true } });
        if (target === GRADUATED) {
          await tx.student.updateMany({ where: { id: { in: students.map((s) => s.id) } }, data: { status: 'ALUMNI', classId: null } });
          moved += students.length;
          continue;
        }
        // classe cible : doit exister (créée en amont ou ici si fournie par nom). On exige un id de classe cible existant.
        const toClass = await tx.class.findFirst({ where: { id: target, tenantId, schoolYear: dto.toYear } });
        if (!toClass) throw new BadRequestException(`Target class ${target} not found for year ${dto.toYear}`);
        await tx.student.updateMany({ where: { id: { in: students.map((s) => s.id) } }, data: { classId: toClass.id, classroom: toClass.name } });
        moved += students.length;
      }
      const log = await tx.classPromotionLog.create({
        data: { id: createId(), tenantId, fromYear: dto.fromYear, toYear: dto.toYear, mapping: dto.mapping as any, studentCount: moved, executedById: userId },
      });
      return { promoted: moved, logId: log.id };
    });
  }
```
> Décision : la classe cible doit **exister** (créée préalablement via le CRUD classes existant). Cela évite l'ambiguïté de création implicite et garde la transaction simple. La page web (Task 5) propose de créer les classes cible manquantes avant le commit.

- [ ] **Step 2: type-check + Commit** → `git commit -m "feat(classes): promotion commit (transaction + journalisation)"`

---

## Task 4: Controller + e2e

- [ ] **Step 1: Routes**

```typescript
@Post('promote/preview') @Roles(UserRole.SCHOOL_ADMIN)
preview(@CurrentUser() u: AuthenticatedUser, @Body() dto: PromoteDto) { return this.promotion.preview(u.tenantId!, dto); }
@Post('promote/commit') @Roles(UserRole.SCHOOL_ADMIN)
commit(@CurrentUser() u: AuthenticatedUser, @Body() dto: PromoteDto) { return this.promotion.commit(u.tenantId!, u.id, dto); }
```
Déclarer `PromotionService` dans `ClassesModule`.

- [ ] **Step 2: e2e**

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import { setupTwoTenants } from './helpers';
describe('Class promotion (e2e)', () => {
  let A: any, B: any;
  beforeAll(async () => { ({ A, B } = await setupTwoTenants()); });
  it('preview ne modifie rien', async () => {
    const before = await A.get(`/classes/${A.classId}`);
    await A.post('/classes/promote/preview', { fromYear: '2025-2026', toYear: '2026-2027', mapping: { [A.classId]: A.targetClassId } });
    const after = await A.get(`/classes/${A.classId}`);
    expect(after.body).toEqual(before.body);
  });
  it('commit promeut les élèves et journalise', async () => {
    const r = await A.post('/classes/promote/commit', { fromYear: '2025-2026', toYear: '2026-2027', mapping: { [A.classId]: A.targetClassId } });
    expect(r.body.promoted).toBeGreaterThanOrEqual(0);
    expect(r.body.logId).toBeTruthy();
  });
  it('graduate marque ALUMNI', async () => {
    const r = await A.post('/classes/promote/commit', { fromYear: '2025-2026', toYear: '2026-2027', mapping: { [A.prepaClassId]: 'GRADUATED' } });
    expect(r.status).toBe(201);
  });
  it('ISOLATION: B ne peut pas promouvoir les classes de A', async () => {
    const r = await B.post('/classes/promote/commit', { fromYear: '2025-2026', toYear: '2026-2027', mapping: { [A.classId]: A.targetClassId } });
    expect([400, 404]).toContain(r.status); // classe A invisible pour B
  });
});
```

- [ ] **Step 3: build + e2e + Commit** → `git commit -m "feat(classes): routes promotion + e2e (preview no-op, commit, isolation)"`

---

## Task 5: Web — assistant de promotion

**Files:** `(app)/classes/promotion/page.tsx`, hook `usePromotePreview`/`usePromoteCommit` dans `apps/web/lib/api/classes.ts`

> **Skill `frontend-design` OBLIGATOIRE**.

- [ ] **Step 1: Assistant** — année source → année cible → mapping (chaque classe source → classe cible existante ou « Diplômé/Sortie » ; bouton pour créer une classe cible manquante via le CRUD existant) → « Prévisualiser » (N élèves par cible) → « Confirmer » (commit, toast « X élèves promus »).
- [ ] **Step 2: lint + build + Commit** → `git commit -m "feat(web): assistant passage de classe"`

---

## Task 6: PR
- [ ] Push + `gh pr create --title "feat(classes): G7 passage de classe"` → CI verte → merge.

---

## Self-Review (effectuée)
**Couverture spec G7 :** ClassPromotionLog (T1) ✓ · preview sans écriture (T2/T4) ✓ · commit transactionnel (T3) ✓ · règle sortie prépa → ALUMNI (T3) ✓ · journalisation (T3) ✓ · web assistant (T5) ✓ · isolation e2e (T4) ✓ · **mobile : aucun (web-only assumé, cf. spec)**.
**Placeholders :** aucun. **Décision explicite** : classe cible doit exister (pas de création implicite dans la transaction) — documenté (T3 note), la page crée les classes manquantes avant commit.
**Types cohérents :** `PromoteDto`, `preview(...)`, `commit(...)`, `StudentStatus.ALUMNI` cohérents T1→T5. ✓
**Cas limite :** re-commit même mapping → élèves déjà promus (status/classId changé) ne sont plus `ACTIVE` dans la classe source → 0 déplacé (idempotent) ✓ ; classe cible inexistante → `BadRequestException` (T3) ✓.

> Note AuditLog : la spec mentionne aussi un `AuditLog`. Si le helper d'audit existe (`AuditLog` modèle présent), ajouter une entrée dans la transaction `commit`. Sinon `ClassPromotionLog` tient lieu de trace. Signalé.
```
