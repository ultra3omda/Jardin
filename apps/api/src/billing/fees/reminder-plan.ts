import type { Prisma } from '@prisma/client';

import { groupBy } from '../../common/group-by';
import { WITHIN_REACH } from '../../notifications/delivery/within-reach';
import { compareByName } from '../../students/student-name-search';
import type { NamedPupilDto, SkippedPupilsDto } from './dto/unpaid.dto';
import { type HeldAssignment, type HeldInstalment, isPupilOfToday } from './held-assignments';
import { oldestFirst } from './instalment-dues';

/** Trace of a round of reminders: it also tells who may not be written to again yet. */
export const REMINDERS_SENT = 'fee.reminders_sent';
/** The least time between two reminders about the same pupil, from one that got to a parent. */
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
  /** Something gets to one of them. The others only read it if they open Klasso. */
  isReached: boolean;
}

export interface ReminderPlan {
  /** What is written in the app of the parents, and leaves for those that something gets to. */
  reminders: Reminder[];
  /** The pupils whose parents nothing gets to: they are still to be reminded. */
  outOfReach: NamedPupilDto[];
  /** The pupils of whom no parent has an account: one is to be linked. */
  withoutParent: NamedPupilDto[];
  /** How many other pupils nobody is written to about, and why. */
  skipped: SkippedPupilsDto;
}

/** Whether something gets to a parent, beside what they read when they open Klasso. */
type Reaches = (parent: RemindedParent) => boolean;

/**
 * Whom to write to, and about what: the parents of the pupils of today, about what
 * is past due and not settled among what was `wanted`, unless they were reminded
 * within a day.
 */
export async function planReminders(
  tx: Prisma.TransactionClient,
  tenantId: string,
  held: readonly HeldAssignment[],
  { wanted, today, reaches }: { wanted: ReadonlySet<string>; today: Date; reaches: Reaches },
): Promise<ReminderPlan> {
  const byName = [...held].sort((a, b) => compareByName(a.student, b.student));
  const byPupil = groupBy(byName, ({ studentId }) => studentId);
  const parentsOf = await parentsToWriteTo(tx, tenantId, [...byPupil.keys()], reaches);
  const { reminded, written } = await writtenWithinADay(tx, tenantId);

  const plan: ReminderPlan = {
    reminders: [],
    outOfReach: [],
    withoutParent: [],
    skipped: { notDue: 0, recentlyReminded: 0, left: 0 },
  };
  for (const [studentId, assignments] of byPupil) {
    const parents = parentsOf.get(studentId) ?? [];
    const dues = pastDue(assignments, wanted, today);
    const reminder = { studentId, dues, parents, isReached: parents.some(reaches) };
    const reason = whyNot(reminder, assignments[0]!, reminded);
    if (reason) {
      plan.skipped[reason] += 1;
      continue;
    }
    if (parents.length === 0) {
      plan.withoutParent.push(pupilOf(assignments[0]!));
      continue;
    }
    if (reminder.isReached) {
      plan.reminders.push(reminder);
      continue;
    }
    plan.outOfReach.push(pupilOf(assignments[0]!));
    // The same line does not fill the app of a family that nothing gets to.
    const unwritten = dues.filter(({ instalment }) => !written.has(instalment.id));
    if (unwritten.length > 0) plan.reminders.push({ ...reminder, dues: unwritten });
  }
  return plan;
}

const pupilOf = ({ studentId, student }: HeldAssignment): NamedPupilDto => ({
  id: studentId,
  name: `${student.firstName} ${student.lastName}`.trim(),
});

function whyNot(
  { studentId, dues }: Reminder,
  assignment: HeldAssignment,
  reminded: ReadonlySet<string>,
): keyof SkippedPupilsDto | null {
  if (!isPupilOfToday(assignment)) return 'left';
  if (dues.length === 0) return 'notDue';
  return reminded.has(studentId) ? 'recentlyReminded' : null;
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

/**
 * The main contacts of each pupil; all their parents when the school named none. When nothing
 * gets to the main contacts, the other parents that something gets to are written to as well.
 */
async function parentsToWriteTo(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentIds: string[],
  reaches: Reaches,
): Promise<Map<string, Reminder['parents']>> {
  const links = await tx.parentStudent.findMany({
    where: { tenantId, studentId: { in: studentIds }, parent: { deletedAt: null } },
    select: { studentId: true, isPrimaryContact: true, parent: { select: WRITTEN_TO } },
  });
  const byPupil = [...groupBy(links, ({ studentId }) => studentId)];
  return new Map(
    byPupil.map(([studentId, ofPupil]) => {
      const main = ofPupil.filter(({ isPrimaryContact }) => isPrimaryContact);
      const first = main.length > 0 ? main : ofPupil;
      const isReached = first.some(({ parent }) => reaches(parent));
      const others = ofPupil.filter((link) => !first.includes(link) && reaches(link.parent));
      const chosen = isReached ? first : [...first, ...others];
      return [studentId, chosen.map(({ parent }) => parent)];
    }),
  );
}

interface LastDay {
  /** The pupils whose parents something got to: they are left in peace. */
  reminded: Set<string>;
  /** The instalments that the parents were written to about, whether anything got to them or not. */
  written: Set<string>;
}

async function writtenWithinADay(tx: Prisma.TransactionClient, tenantId: string): Promise<LastDay> {
  const rounds = await tx.auditLog.findMany({
    where: { tenantId, action: REMINDERS_SENT, createdAt: { gt: new Date(Date.now() - PEACE_MS) } },
    select: { metadata: true },
  });
  const reached = rounds.flatMap(({ metadata }) => {
    // A round written before the pupils were named only has their number: all of them count.
    const unreached = new Set(idsIn(metadata, 'outOfReach'));
    return idsIn(metadata, 'studentIds').filter((id) => !unreached.has(id));
  });
  return {
    reminded: new Set(reached),
    written: new Set(rounds.flatMap(({ metadata }) => idsIn(metadata, 'installmentIds'))),
  };
}

function idsIn(metadata: Prisma.JsonValue, key: string): string[] {
  if (metadata === null || typeof metadata !== 'object' || Array.isArray(metadata)) return [];
  const ids = metadata[key];
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}
