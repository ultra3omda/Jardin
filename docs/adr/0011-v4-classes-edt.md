# 0011 — V4 Classes + Affectations + EDT (recurring weekly slots)

**Date:** 2026-05-26
**Status:** Accepted (D31)
**Deciders:** User

## Context

V2 introduced Students with a free-text `classroom` field. V4 adds a real
`Class` entity, multi-teacher assignments per class (with subjects), and an
EDT (emploi du temps) primitive for weekly schedules.

## Decision

### Models (D31 lock — recurring weekly slots)

- **`Class`** — id, tenantId, name, level (e.g. "CP"), schoolYear ("2025-2026" ISO), soft-delete. Unique per `(tenantId, schoolYear, name)`.
- **`ClassTeacher`** — pivot User(TEACHER) ↔ Class with `subject` and `isMainTeacher`. Unique per `(classId, teacherUserId, subject)`.
- **`TimeSlot`** — Weekly recurring slot anchored to `dayOfWeek` (1=Lundi..7=Dimanche ISO-8601) + `periodStart` / `periodEnd` (HH:MM 24h strings). `teacherUserId` nullable (planned but unassigned slots allowed). `room` optional.

Rejected alternative: **Explicit dated slots** — 1 row per concrete session. Better for holidays/derogations but ×40 the volume, requires materializing the calendar. Reported V11+ if real need emerges.

### EDT UI — custom grid (no calendar lib)

7-day × 11-hour grid (08:00–18:00), CSS table, slot cells aligned by `periodStart` hour. Delete-on-hover.

Rejected: FullCalendar (250KB+), react-big-calendar (datetime events), shadcn-ui Calendar (month-picker).

### API surface

```
GET    /api/classes                            list (filter ?schoolYear=)
POST   /api/classes                            create (SCHOOL_ADMIN)
GET    /api/classes/:id                        detail incl. teachers + slots
PATCH  /api/classes/:id                        update name/level
DELETE /api/classes/:id                        soft-delete
POST   /api/classes/:id/teachers               assign teacher with subject
DELETE /api/classes/teachers/:assignmentId     unassign
POST   /api/classes/:id/timeslots              create slot
PATCH  /api/classes/timeslots/:slotId          edit slot
DELETE /api/classes/timeslots/:slotId          delete slot
```

All under JwtAuth + RolesGuard. List/detail open to TEACHER/STAFF/PARENT, mutations restricted to SCHOOL_ADMIN.

### Tenant isolation

Every query includes `tenantId: user.tenantId`. SUPER_ADMIN can't yet hit /classes (no tenant in JWT) — cross-tenant inspection deferred to V11.

## Consequences

**Positive :**
- Simple model, fits 95% of primary schools.
- Weekly grid UI is zero-dep, easy to style and accessibility-friendly.
- Migration path to V4-B drag/drop and Student.classId FK is straightforward.

**Negative :**
- Holiday weeks / derogation can't be modeled in V4-A — V11.
- ~~Teacher hour-conflict detection not enforced — V4-B.~~ Enforced since 2026-12-23, see below.
- No iCal export — V9.

## V4-A explicit out-of-scope (V4-B / V11)

- Drag/drop slots (V4-B)
- TEACHER persona dashboard "Mes classes" + "Mon EDT" (V4-B)
- Bulk EDT CSV import (V4-B)
- `Student.classId` FK migration from string `classroom` (V4-B)
- Holiday/derogation overrides (V11)
- Teacher hour-conflict detection (V4-B or V11)
- iCal/.ics export (V9)
- Unit tests (constraints isolés en faveur d'un livrable rapide; CI e2e couvre type-check + lint + build)

## Amendment of 2026-12-23

- **A class, a teacher or a room is in one place at a time.** Creating or moving a lesson over another one of the same school year is refused with 409: `CLASS_ALREADY_HAS_LESSON`, `TEACHER_ALREADY_TEACHING` or `ROOM_ALREADY_USED`. The answer names the other lesson (`conflict`). Only the room can be shared, with `allowRoomConflict: true`. Overlaps typed before the rule stay, and do not prevent a change of subject.
- **Deleting is for empty classes.** 409 `CLASS_NOT_EMPTY` with `studentCount` otherwise. The deleted row keeps its history under the name `CP-A (supprimée)`, because the unique key also covers deleted rows and would forbid the name for the whole year.
- **The school year can be corrected** until the class has an evaluation or an attendance, then 409 `CLASS_YEAR_LOCKED`.
- **Renaming** a class rewrites the copy of its name on its pupils' files (`Student.classroom`), in the same transaction.
- **The subject of an assignment is optional**: a nursery has none. It defaults to `Éducatrice du groupe` in a kindergarten and `Enseignant principal` elsewhere.
- **Parents** only see the classes of their children, whatever the query says, and the names of the teachers without their address. A teacher whose account is closed is shown to the direction only (`isActive: false`); to everybody else the lesson has no teacher.
- `GET /api/classes/my-schedule` answers for the current school year unless another one is asked for, and says which one it is (`schoolYear`).
- **The end-of-year promotion can be explained and undone.** The preview lists the current pupils who would be left without a class of the new year. `exceptions` sends a pupil elsewhere than their class (repeating, leaving). The commit writes who came from where in the audit trail (`class.promotion_committed`, ids only) and `POST /api/classes/promote/:logId/undo` reads it back: it returns whoever is still where the promotion put them, graduates included, and leaves alone those who moved since. Promotions older than this amendment have no such trace and cannot be undone (`canBeUndone: false`).

## References

- Migration: `apps/api/prisma/migrations/20260526210000_v4_classes_edt/`
- Backend: `apps/api/src/classes/` (controller + service + dto + module)
- Frontend: `apps/web/app/[locale]/(app)/classes/` (list + create + detail with grid)
- Proxy: `apps/web/app/api/classes/[...action]/route.ts`
- Client: `apps/web/lib/api/classes.ts`
