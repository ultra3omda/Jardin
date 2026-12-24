import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma, TimeSlot } from '@prisma/client';

import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { CLASS_NOT_FOUND, schoolYearToday } from './class-lookup';
import { toLesson } from './class-response';
import {
  type CreateTimeSlotDto,
  type MyScheduleResponseDto,
  type TimeSlotResponseDto,
  type UpdateTimeSlotDto,
} from './dto/class.dto';
import { type Claim, type LessonPlan, refuseConflicts } from './lesson-conflicts';
import { teacherOrThrow } from './teacher-check';

const SLOT_NOT_FOUND = { code: 'SLOT_NOT_FOUND', message: "Ce créneau n'existe plus." };
const EVERYTHING: readonly Claim[] = ['class', 'teacher', 'room'];
/** What the audit trail says of a lesson. */
const TRACED = [
  'subject',
  'dayOfWeek',
  'periodStart',
  'periodEnd',
  'teacherUserId',
  'room',
] as const;

/** Those who write the timetable of a year take turns: each must see what the other has just booked. */
const turnOf = (tenantId: string, schoolYear: string): string =>
  `timetable:${tenantId}:${schoolYear}`;

/** The weekly lessons of the classes, and the timetable of whoever teaches them. */
@Injectable()
export class TimetableService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** The caller's own lessons, all classes together, for one school year: today's by default. */
  async mySchedule(user: AuthenticatedUser, schoolYear?: string): Promise<MyScheduleResponseDto> {
    const tenantId = tenantOf(user);
    const year = schoolYear || (await schoolYearToday(this.prisma, tenantId));
    const lessons = await this.prisma.timeSlot.findMany({
      where: { tenantId, teacherUserId: user.id, class: { deletedAt: null, schoolYear: year } },
      orderBy: [{ dayOfWeek: 'asc' }, { periodStart: 'asc' }],
      include: { class: { select: { name: true } } },
    });
    return {
      schoolYear: year,
      items: lessons.map((lesson) => ({
        id: lesson.id,
        classId: lesson.classId,
        className: lesson.class.name,
        dayOfWeek: lesson.dayOfWeek,
        periodStart: lesson.periodStart,
        periodEnd: lesson.periodEnd,
        subject: lesson.subject,
        room: lesson.room,
      })),
      total: lessons.length,
    };
  }

  async addLesson(
    classId: string,
    dto: CreateTimeSlotDto,
    user: AuthenticatedUser,
  ): Promise<TimeSlotResponseDto> {
    const tenantId = tenantOf(user);
    const schoolClass = await this.prisma.class.findFirst({
      where: { id: classId, tenantId, deletedAt: null },
      select: { schoolYear: true },
    });
    if (!schoolClass) throw new NotFoundException(CLASS_NOT_FOUND);

    const plan: LessonPlan = {
      classId,
      dayOfWeek: dto.dayOfWeek,
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
      teacherUserId: dto.teacherUserId || null,
      room: dto.room || null,
    };
    refuseBackwardHours(plan);
    if (plan.teacherUserId) await teacherOrThrow(this.prisma, tenantId, plan.teacherUserId);

    const { schoolYear } = schoolClass;
    const claims = claimsOf(EVERYTHING, dto.allowRoomConflict);
    const created = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, turnOf(tenantId, schoolYear));
      await refuseConflicts(tx, { tenantId, schoolYear }, plan, claims);
      return tx.timeSlot.create({
        data: { id: createId(), tenantId, ...plan, subject: dto.subject },
      });
    });
    return toLesson(created);
  }

  async changeLesson(
    id: string,
    dto: UpdateTimeSlotDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<TimeSlotResponseDto> {
    const tenantId = tenantOf(user);
    const changes = toChanges(dto);
    const updated = await this.prisma.$transaction(async (tx) => {
      const { schoolYear } = (await findLesson(tx, tenantId, id)).class;
      await waitForTurn(tx, turnOf(tenantId, schoolYear));
      // Read again: a colleague may have moved it in the meantime.
      const lesson = await findLesson(tx, tenantId, id);

      const plan = changedPlan(lesson, changes);
      refuseBackwardHours(plan);
      if (plan.teacherUserId && plan.teacherUserId !== lesson.teacherUserId) {
        await teacherOrThrow(tx, tenantId, plan.teacherUserId);
      }
      const claims = claimsOf(newClaims(lesson, plan), dto.allowRoomConflict);
      await refuseConflicts(tx, { tenantId, schoolYear, lessonId: id }, plan, claims);

      const traced = describeChanges(lesson, changes, { show: TRACED });
      if (traced.fields.length > 0) {
        await this.trace(tx, 'lesson.updated', lesson, traced, user, meta);
      }
      return tx.timeSlot.update({ where: { id }, data: changes });
    });
    return toLesson(updated);
  }

  async removeLesson(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    const lesson = await this.prisma.timeSlot.findFirst({
      where: { id, tenantId: tenantOf(user) },
    });
    if (!lesson) throw new NotFoundException(SLOT_NOT_FOUND);
    const facts = Object.fromEntries(TRACED.map((field) => [field, lesson[field]]));
    await this.prisma.$transaction(async (tx) => {
      await tx.timeSlot.delete({ where: { id } });
      await this.trace(tx, 'lesson.deleted', lesson, facts, user, meta);
    });
  }

  private trace(
    tx: Prisma.TransactionClient,
    action: string,
    { id, classId }: TimeSlot,
    details: Prisma.InputJsonObject,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<void> {
    const metadata = { lessonId: id, classId, ...details };
    return this.audit.record({ action, resource: 'lesson', metadata }, user, meta, tx);
  }
}

async function findLesson(
  db: Pick<Prisma.TransactionClient, 'timeSlot'>,
  tenantId: string,
  id: string,
): Promise<TimeSlot & { class: { schoolYear: string } }> {
  const lesson = await db.timeSlot.findFirst({
    where: { id, tenantId },
    include: { class: { select: { schoolYear: true } } },
  });
  if (!lesson) throw new NotFoundException(SLOT_NOT_FOUND);
  return lesson;
}

function tenantOf(user: AuthenticatedUser): string {
  if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  return user.tenantId;
}

type LessonChanges = Partial<LessonPlan & Pick<TimeSlot, 'subject'>>;

/** What was sent and nothing else. `null`, or an empty text, takes the teacher or the room away. */
function toChanges(dto: UpdateTimeSlotDto): LessonChanges {
  return {
    dayOfWeek: dto.dayOfWeek,
    periodStart: dto.periodStart,
    periodEnd: dto.periodEnd,
    subject: dto.subject,
    teacherUserId: dto.teacherUserId === undefined ? undefined : dto.teacherUserId || null,
    room: dto.room === undefined ? undefined : dto.room || null,
  };
}

/** The lesson as it will be. */
function changedPlan(lesson: TimeSlot, changes: LessonChanges): LessonPlan {
  const { teacherUserId = lesson.teacherUserId, room = lesson.room } = changes;
  return {
    classId: lesson.classId,
    dayOfWeek: changes.dayOfWeek ?? lesson.dayOfWeek,
    periodStart: changes.periodStart ?? lesson.periodStart,
    periodEnd: changes.periodEnd ?? lesson.periodEnd,
    teacherUserId,
    room,
  };
}

/** An overlap typed before it was refused must not prevent a change that has nothing to do with it. */
function newClaims(before: TimeSlot, after: LessonPlan): readonly Claim[] {
  const isMoved =
    before.dayOfWeek !== after.dayOfWeek ||
    before.periodStart !== after.periodStart ||
    before.periodEnd !== after.periodEnd;
  if (isMoved) return EVERYTHING;

  const claims: Claim[] = [];
  if (before.teacherUserId !== after.teacherUserId) claims.push('teacher');
  if (before.room !== after.room) claims.push('room');
  return claims;
}

/** A room can be shared, a gymnasium for example, when the direction says so. */
function claimsOf(claims: readonly Claim[], allowRoomConflict = false): ReadonlySet<Claim> {
  return new Set(claims.filter((claim) => claim !== 'room' || !allowRoomConflict));
}

function refuseBackwardHours({ periodStart, periodEnd }: LessonPlan): void {
  if (periodEnd > periodStart) return;
  throw new BadRequestException({
    code: 'INVALID_TIME_RANGE',
    message: "L'heure de fin doit être après l'heure de début.",
  });
}
