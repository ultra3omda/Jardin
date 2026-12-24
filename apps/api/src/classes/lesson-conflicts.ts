import { ConflictException } from '@nestjs/common';
import type { Prisma, TimeSlot } from '@prisma/client';

import { sameText } from '../common/prisma/same-text';

const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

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
    if (rival) throw classConflict(rival);
  }
  if (claims.has('teacher') && plan.teacherUserId) {
    const rival = await rivalWith({ teacherUserId: plan.teacherUserId });
    if (rival) throw teacherConflict(rival);
  }
  if (claims.has('room') && plan.room) {
    const rival = await rivalWith({ room: sameText(plan.room) });
    if (rival) throw roomConflict(rival);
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

function classConflict(rival: Rival): ConflictException {
  return conflict(
    'CLASS_ALREADY_HAS_LESSON',
    rival,
    `${rival.class.name} a déjà « ${rival.subject} » ${hoursOf(rival)}.`,
  );
}

function teacherConflict(rival: Rival): ConflictException {
  return conflict(
    'TEACHER_ALREADY_TEACHING',
    rival,
    `${teacherOf(rival)} enseigne déjà « ${rival.subject} » à ${rival.class.name} ${hoursOf(rival)}.`,
  );
}

function roomConflict(rival: Rival): ConflictException {
  return conflict(
    'ROOM_ALREADY_USED',
    rival,
    `${rival.room} est déjà prise par ${rival.class.name} ${hoursOf(rival)}.`,
  );
}

/** The other lesson travels with the code, for the languages the sentence is not in. */
function conflict(code: string, rival: Rival, message: string): ConflictException {
  return new ConflictException({
    code,
    message,
    conflict: {
      slotId: rival.id,
      className: rival.class.name,
      subject: rival.subject,
      dayOfWeek: rival.dayOfWeek,
      periodStart: rival.periodStart,
      periodEnd: rival.periodEnd,
      teacherName: teacherOf(rival),
      room: rival.room,
    },
  });
}

function teacherOf({ teacher }: Rival): string | null {
  return teacher && `${teacher.firstName} ${teacher.lastName}`;
}

function hoursOf({ dayOfWeek, periodStart, periodEnd }: Rival): string {
  return `le ${DAYS[dayOfWeek - 1]} de ${periodStart} à ${periodEnd}`;
}
