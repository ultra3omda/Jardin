import { namedRefusal, type NamedRefusal } from '@ecole-saas/shared';
import { ConflictException } from '@nestjs/common';
import type { Prisma, TimeSlot } from '@prisma/client';

import { sameText } from '../common/prisma/same-text';

/** What a lesson takes up: a class, perhaps a teacher and a room, for some hours of the week. */
export type LessonPlan = Pick<
  TimeSlot,
  'classId' | 'dayOfWeek' | 'periodStart' | 'periodEnd' | 'teacherUserId' | 'room'
>;

/** Which of them must be free. A lesson only has to prove what it asks for anew. */
export type Claim = 'class' | 'teacher' | 'room';

export interface PlanScope {
  tenantId: string;
  /** Next year's timetable is written while this year's one is running. */
  schoolYear: string;
  /** The lesson being changed, which cannot be in its own way. */
  lessonId?: string;
}

const RIVAL_INCLUDE = {
  class: { select: { name: true } },
  teacher: { select: { firstName: true, lastName: true } },
} satisfies Prisma.TimeSlotInclude;

type Rival = Prisma.TimeSlotGetPayload<{ include: typeof RIVAL_INCLUDE }>;

type Db = Pick<Prisma.TransactionClient, 'timeSlot'>;

/** Refuses, with a 409 naming the other lesson, to use twice what can only be used once. */
export async function refuseConflicts(
  db: Db,
  scope: PlanScope,
  plan: LessonPlan,
  claims: ReadonlySet<Claim>,
): Promise<void> {
  const rivalWith = (where: Prisma.TimeSlotWhereInput): Promise<Rival | null> =>
    db.timeSlot.findFirst({
      where: { ...sameHours(scope, plan), ...where },
      include: RIVAL_INCLUDE,
      orderBy: { periodStart: 'asc' },
    });

  if (claims.has('class')) {
    const rival = await rivalWith({ classId: plan.classId });
    if (rival) throw conflict('CLASS_ALREADY_HAS_LESSON', rival);
  }
  if (claims.has('teacher') && plan.teacherUserId) {
    const rival = await rivalWith({ teacherUserId: plan.teacherUserId });
    if (rival) throw conflict('TEACHER_ALREADY_TEACHING', rival);
  }
  if (claims.has('room') && plan.room) {
    const rival = await rivalWith({ room: sameText(plan.room) });
    if (rival) throw conflict('ROOM_ALREADY_USED', rival);
  }
}

/** Two lessons that only touch, 8-9 then 9-10, do not overlap. */
function sameHours(
  { tenantId, schoolYear, lessonId }: PlanScope,
  { dayOfWeek, periodStart, periodEnd }: LessonPlan,
): Prisma.TimeSlotWhereInput {
  return {
    tenantId,
    dayOfWeek,
    periodStart: { lt: periodEnd },
    periodEnd: { gt: periodStart },
    class: { schoolYear, deletedAt: null },
    ...(lessonId ? { id: { not: lessonId } } : {}),
  };
}

/** The other lesson travels with the code: each reader is told about it in their language. */
function conflict(code: NamedRefusal, rival: Rival): ConflictException {
  const { teacher } = rival;
  const details = {
    conflict: {
      slotId: rival.id,
      className: rival.class.name,
      subject: rival.subject,
      dayOfWeek: rival.dayOfWeek,
      periodStart: rival.periodStart,
      periodEnd: rival.periodEnd,
      teacherName: teacher && `${teacher.firstName} ${teacher.lastName}`,
      room: rival.room,
    },
  };
  return new ConflictException({ code, message: namedRefusal('fr', code, details), ...details });
}
