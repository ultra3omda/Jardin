import type { Prisma } from '@prisma/client';

import { groupBy } from '../../imports/educakids/group-by';
import { WITHIN_REACH } from '../../notifications/delivery/within-reach';
import type { SkippedPupilsDto } from './dto/unpaid.dto';
import { type HeldAssignment, type HeldInstalment, isPupilOfToday } from './held-assignments';
import { oldestFirst } from './instalment-dues';

/** Trace of a round of reminders: it also tells who may not be written to again yet. */
export const REMINDERS_SENT = 'fee.reminders_sent';
/** The least time between two reminders about the same pupil. */
const PEACE_MS = 24 * 3_600_000;

/** An instalment that is past due, and the fee it is a part of. */
export interface Due {
  fee: string;
  instalment: HeldInstalment;
}

const WRITTEN_TO = { id: true, phone: true, ...WITHIN_REACH } satisfies Prisma.UserSelect;

/** A parent to write to, and by which ways. */
export type RemindedParent = Prisma.UserGetPayload<{ select: typeof WRITTEN_TO }>;

export interface Reminder {
  studentId: string;
  /** From the oldest. */
  dues: Due[];
  parents: RemindedParent[];
}

export interface ReminderPlan {
  reminders: Reminder[];
  /** How many pupils nobody is written to about, and why. */
  skipped: SkippedPupilsDto;
}

/**
 * Whom to write to, and about what: the parents of the pupils of today, about what
 * is past due and not settled among what was `wanted`, unless they were reminded
 * within a day.
 */
export async function planReminders(
  tx: Prisma.TransactionClient,
  tenantId: string,
  held: readonly HeldAssignment[],
  { wanted, today }: { wanted: ReadonlySet<string>; today: Date },
): Promise<ReminderPlan> {
  const byPupil = groupBy(held, ({ studentId }) => studentId);
  const parents = await parentsToWriteTo(tx, tenantId, [...byPupil.keys()]);
  const reminded = await remindedWithinADay(tx, tenantId);

  const plan: ReminderPlan = {
    reminders: [],
    skipped: { notDue: 0, recentlyReminded: 0, withoutParent: 0, left: 0 },
  };
  for (const [studentId, assignments] of byPupil) {
    const reminder = {
      studentId,
      dues: pastDue(assignments, wanted, today),
      parents: parents.get(studentId) ?? [],
    };
    const reason = whyNot(reminder, assignments[0]!, reminded);
    if (reason) plan.skipped[reason] += 1;
    else plan.reminders.push(reminder);
  }
  return plan;
}

function whyNot(
  { studentId, dues, parents }: Reminder,
  assignment: HeldAssignment,
  reminded: ReadonlySet<string>,
): keyof SkippedPupilsDto | null {
  if (!isPupilOfToday(assignment)) return 'left';
  if (dues.length === 0) return 'notDue';
  if (reminded.has(studentId)) return 'recentlyReminded';
  return parents.length === 0 ? 'withoutParent' : null;
}

/** An instalment is late the day after its date. */
function pastDue(
  assignments: readonly HeldAssignment[],
  wanted: ReadonlySet<string>,
  today: Date,
): Due[] {
  return assignments
    .flatMap(({ feeType, installments }) =>
      installments.map((instalment) => ({ fee: feeType.name, instalment })),
    )
    .filter(
      ({ instalment: { id, dueDate, left } }) => wanted.has(id) && dueDate < today && left.gt(0),
    )
    .sort((a, b) => oldestFirst(a.instalment, b.instalment));
}

/** The main contacts of each pupil; all their parents when the school named none. */
async function parentsToWriteTo(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentIds: string[],
): Promise<Map<string, Reminder['parents']>> {
  const links = await tx.parentStudent.findMany({
    where: { tenantId, studentId: { in: studentIds }, parent: { deletedAt: null } },
    select: { studentId: true, isPrimaryContact: true, parent: { select: WRITTEN_TO } },
  });
  const byPupil = [...groupBy(links, ({ studentId }) => studentId)];
  return new Map(
    byPupil.map(([studentId, ofPupil]) => {
      const main = ofPupil.filter(({ isPrimaryContact }) => isPrimaryContact);
      return [studentId, (main.length > 0 ? main : ofPupil).map(({ parent }) => parent)];
    }),
  );
}

async function remindedWithinADay(
  tx: Prisma.TransactionClient,
  tenantId: string,
): Promise<Set<string>> {
  const rounds = await tx.auditLog.findMany({
    where: { tenantId, action: REMINDERS_SENT, createdAt: { gt: new Date(Date.now() - PEACE_MS) } },
    select: { metadata: true },
  });
  return new Set(rounds.flatMap(({ metadata }) => pupilsOf(metadata)));
}

function pupilsOf(metadata: Prisma.JsonValue): string[] {
  if (metadata === null || typeof metadata !== 'object' || Array.isArray(metadata)) return [];
  const { studentIds } = metadata;
  if (!Array.isArray(studentIds)) return [];
  return studentIds.filter((id): id is string => typeof id === 'string');
}
