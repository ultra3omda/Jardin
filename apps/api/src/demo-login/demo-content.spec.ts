import { isoDateIn, isUndeliverableEmail } from '@ecole-saas/shared';
import { type Prisma, UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { DEMO_TIME_ZONE, isSchoolDay } from '../../prisma/demo/demo-clock';
import type { RowOf } from '../../prisma/demo/school-rows';
import { brokenLinks, demoSchoolOn, doubles, SOME_DAYS } from '../../test/support/demo-rows';
import { DEMO_SCHOOL_SLUGS } from './demo-login.tenants';

const EVERY_MODULE = [
  'User Class ClassTeacher TimeSlot Student ParentStudent',
  'Attendance DailyLogEntry Observation Activity ActivityParticipation ActivityReport',
  'HealthRecord InfirmaryVisit Vaccination',
  'Dish CanteenMenu MealPlan CanteenReservation BusRoute BusStop TransportAssignment',
  'SecurityIncident VisitorLog SafetyDrill',
  'EmployerProfile EmployeeFile EmploymentContract ContractSalaryStep',
  'LeaveRequest Payslip PayslipComponent',
  'FeeType FeeAssignment FeeInstallment Invoice InvoiceCounter InvoiceItem Payment',
  'CashRegisterSession CashMovement Supplier Expense TenantSubscription PaymentTransaction',
  'Conversation ConversationParticipant Message Notification Announcement',
  'AppointmentType AppointmentSlot Appointment SchoolCalendarEvent AuditLog',
].flatMap((names) => names.split(' '));

const PRIMARY_ONLY = [
  'Subject TeacherSubject GradePeriod Evaluation Grade Bulletin',
  'Homework HomeworkSubmission DisciplineIncident',
].flatMap((names) => names.split(' '));

/** The holidays that would fall now, and a counter for each year in which invoices were made. */
const VARYING = ['SchoolCalendarEvent', 'InvoiceCounter'];

/** What takes place at school, and the column that says when. */
const LIVED: [Prisma.ModelName, string][] = [
  ['Attendance', 'date'],
  ['DailyLogEntry', 'date'],
  ['CanteenMenu', 'date'],
  ['CanteenReservation', 'date'],
  ['Evaluation', 'date'],
  ['Homework', 'dueDate'],
  ['Bulletin', 'generatedAt'],
  ['Activity', 'scheduledAt'],
  ['Observation', 'observedAt'],
  ['DisciplineIncident', 'occurredAt'],
  ['InfirmaryVisit', 'visitedAt'],
  ['SecurityIncident', 'occurredAt'],
  ['SafetyDrill', 'conductedAt'],
  ['VisitorLog', 'checkInAt'],
  ['CashRegisterSession', 'openedAt'],
  ['Payment', 'paidAt'],
];

describe.each(DEMO_SCHOOL_SLUGS)('The school %s', (slug) => {
  it('has something in every module of its kind, and nothing of the other kind', () => {
    const { rows } = demoSchoolOn(slug, '2026-12-23');

    const filled = Object.keys(rows).filter((table) => rows[table as keyof typeof rows]?.length);
    const expected = slug === 'demo-ecole' ? [...EVERY_MODULE, ...PRIMARY_ONLY] : EVERY_MODULE;
    expect(filled.sort()).toEqual([...expected].sort());
  });

  it('holds together: every link leads to a row, and no row is there twice', () => {
    for (const day of SOME_DAYS) {
      const written = demoSchoolOn(slug, day);

      expect(brokenLinks(written), day).toEqual([]);
      expect(doubles(written), day).toEqual([]);
    }
  });

  it('has a family that no message gets to, for the pages that say so', () => {
    const { of } = demoSchoolOn(slug, '2026-12-23');
    const parents = of('User').filter(({ role }) => role === UserRole.PARENT);
    const withEmail = parents.filter(({ email }) => !isUndeliverableEmail(email));
    const addresses = new Map(parents.map(({ id, email }) => [id, email]));

    const outOfReach = of('Student').filter(({ id }) =>
      of('ParentStudent')
        .filter(({ studentId }) => studentId === id)
        .every(({ parentUserId }) => isUndeliverableEmail(addresses.get(parentUserId) ?? '')),
    );

    expect(outOfReach).toHaveLength(1);
    expect(isUndeliverableEmail(outOfReach[0]!.parentEmail)).toBe(true);
    expect(withEmail).toHaveLength(parents.length - 1);
  });

  it('gives its rows ids of the usual shape, by which some pages recognise them', () => {
    const { rows } = demoSchoolOn(slug, '2026-12-23');

    const ids = Object.values(rows).flatMap((written) =>
      written.flatMap((row) => ('id' in row ? [String(row.id)] : [])),
    );
    expect(ids.length).toBeGreaterThan(1000);
    expect(ids.filter((id) => !/^[a-z][a-z0-9]{23}$/.test(id))).toEqual([]);
  });

  it('has the same rows every day, but the holidays and the counters of the invoices', () => {
    const [first, ...others] = SOME_DAYS.map((day) => {
      const { rows } = demoSchoolOn(slug, day);
      const ids = Object.entries(rows)
        .filter(([table]) => !VARYING.includes(table))
        .map(([table, written]) => [table, written.length]);
      return Object.fromEntries(ids);
    });

    for (const [i, counts] of others.entries()) expect(counts, SOME_DAYS[i + 1]).toEqual(first);
  });

  it('is closed on Sundays and on the holidays of the whole country', () => {
    for (const day of SOME_DAYS) {
      const { rows, school } = demoSchoolOn(slug, day);
      const lived = LIVED.flatMap(([table, column]) =>
        ((rows[table] ?? []) as unknown as Record<string, Date>[]).map((row) => ({
          table,
          on: isoDateIn(DEMO_TIME_ZONE, new Date(row[column])),
        })),
      );

      // Whoever opens the demo on such a day finds it at work all the same.
      const surprising = lived.filter(({ on }) => on !== school.clock.today && !isSchoolDay(on));
      expect(surprising, day).toEqual([]);
    }
  });

  it('never says of something to come that it is done', () => {
    for (const day of SOME_DAYS) {
      const written = demoSchoolOn(slug, day);
      const { now } = written.school.clock;

      const early = doneDates(written).filter(({ at }) => at > now);
      expect(early, day).toEqual([]);
    }
  });
});

type Written = ReturnType<typeof demoSchoolOn>;

interface DoneDate {
  what: string;
  at: Date;
}

const asDate = (value: unknown): Date => new Date(value as Date | string);

/** Everything that says when it happened. */
function doneDates({ of }: Written): DoneDate[] {
  const servedOn = of('CanteenReservation').filter(({ status }) => status === 'SERVED');
  const graded = new Set(of('Grade').map(({ evaluationId }) => evaluationId));
  const past = new Set(['COMPLETED', 'NO_SHOW']);
  const heldSlots = new Set(
    of('Appointment')
      .filter(({ status }) => past.has(String(status)))
      .map(({ slotId }) => slotId),
  );
  return [
    ...dates('Announcement', of('Announcement'), ['publishAt', 'createdAt']),
    ...dates('Message', of('Message'), ['createdAt', 'readAt']),
    ...dates('Notification', of('Notification'), ['createdAt', 'readAt']),
    ...dates('ConversationParticipant', of('ConversationParticipant'), ['lastReadAt']),
    ...dates('Invoice', of('Invoice'), ['createdAt', 'paidAt']),
    ...dates('Payment', of('Payment'), ['paidAt']),
    ...dates('PaymentTransaction', of('PaymentTransaction'), ['paidAt', 'createdAt']),
    ...dates('Expense', of('Expense'), ['paidAt']),
    ...dates('CashRegisterSession', of('CashRegisterSession'), ['openedAt', 'closedAt']),
    ...dates('CashMovement', of('CashMovement'), ['createdAt']),
    ...dates('Grade', of('Grade'), ['createdAt']),
    ...dates('Bulletin', of('Bulletin'), ['generatedAt']),
    ...dates('HomeworkSubmission', of('HomeworkSubmission'), ['submittedAt']),
    ...dates('DisciplineIncident', of('DisciplineIncident'), ['occurredAt', 'resolvedAt']),
    ...dates('Observation', of('Observation'), ['observedAt', 'createdAt']),
    ...dates('ActivityReport', of('ActivityReport'), ['generatedAt']),
    ...dates('InfirmaryVisit', of('InfirmaryVisit'), ['visitedAt']),
    ...dates('Vaccination', of('Vaccination'), ['administeredAt']),
    ...dates('SecurityIncident', of('SecurityIncident'), ['occurredAt', 'resolvedAt']),
    ...dates('VisitorLog', of('VisitorLog'), ['checkInAt', 'checkOutAt']),
    ...dates('SafetyDrill', of('SafetyDrill'), ['conductedAt']),
    ...dates('LeaveRequest', of('LeaveRequest'), ['createdAt', 'reviewedAt']),
    ...dates('Payslip', of('Payslip'), ['issuedAt']),
    ...dates('User', of('User'), ['createdAt', 'emailVerifiedAt', 'lastLoginAt']),
    ...dates('AuditLog', of('AuditLog'), ['createdAt']),
    ...dates('Attendance', of('Attendance'), ['date']),
    ...dates('DailyLogEntry', of('DailyLogEntry'), ['date']),
    ...dates('CanteenReservation', servedOn, ['date']),
    ...dates(
      'Evaluation',
      of('Evaluation').filter(({ id }) => graded.has(id)),
      ['date'],
    ),
    ...dates(
      'AppointmentSlot',
      of('AppointmentSlot').filter(({ id }) => heldSlots.has(id)),
      ['endsAt'],
    ),
  ];
}

function dates<T extends object>(table: string, rows: T[], columns: (keyof T)[]): DoneDate[] {
  return rows.flatMap((row) =>
    columns
      .filter((column) => row[column])
      .map((column) => ({
        what: `${table}.${String(column)} ${(row as Partial<RowOf<'Class'>>).id ?? ''}`,
        at: asDate(row[column]),
      })),
  );
}
