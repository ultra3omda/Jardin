/** What the team did in the last days, as the audit trail of Klasso keeps it. */
import type { Prisma } from '@prisma/client';

import { instantAt } from '../demo-clock';
import type { DemoPupil, DemoSchool } from '../demo-school';
import type { SchoolRows } from '../school-rows';

export interface TracePlan {
  /** Account of who did it. */
  by: string;
  daysAgo: number;
  at: string;
  action: string;
  resource: string;
  metadata: Prisma.InputJsonObject;
}

export function traceRows(school: DemoSchool, plans: TracePlan[]): SchoolRows {
  return {
    AuditLog: [...usualTraces(school), ...plans].map(({ by, daysAgo, at, ...facts }) => ({
      id: school.rowId('trace', facts.action, daysAgo, at),
      userId: school.accountId(by),
      ...facts,
      createdAt: instantAt(school.clock.pastDays[daysAgo - 1], at),
    })),
  };
}

/** How the trail writes a value that was replaced. */
export const changed = <T extends string | number>(
  field: string,
  from: T,
  to: T,
): Prisma.InputJsonObject => ({
  fields: [field],
  values: { [field]: { from, to } },
});

/** The demo child came late three school days ago: the register is right since that morning. */
const LATE_DAYS_AGO = 3;

function usualTraces(school: DemoSchool): TracePlan[] {
  const [child] = school.children;
  const [group] = school.classes;
  const newcomer = group.pupils[group.pupils.length - 1];
  return [
    {
      by: group.teacher,
      daysAgo: LATE_DAYS_AGO,
      at: '08:35',
      action: 'attendance.corrected',
      resource: 'attendance',
      metadata: {
        classId: group.id,
        date: school.clock.pastDays[LATE_DAYS_AGO - 1],
        changes: [{ studentId: child.id, ...changed('status', 'ABSENT', 'LATE') }],
      },
    },
    {
      by: 'admin',
      daysAgo: 5,
      at: '14:05',
      action: 'student.updated',
      resource: 'student',
      metadata: { studentId: newcomer.id, fields: ['medicalNotes'], values: {} },
    },
    {
      by: 'admin',
      daysAgo: 5,
      at: '14:10',
      action: 'parent_link.updated',
      resource: 'parent_link',
      metadata: { ...linkOf(newcomer), ...changed('relationType', 'GUARDIAN', 'MOTHER') },
    },
    {
      by: 'staff',
      daysAgo: 6,
      at: '09:50',
      action: 'student.exported',
      resource: 'student',
      metadata: {
        count: group.pupils.length,
        columns: ['firstName', 'lastName', 'classroom'],
        studentIds: group.pupils.map(({ id }) => id),
      },
    },
  ];
}

const linkOf = ({ id, motherId }: DemoPupil): Prisma.InputJsonObject => ({
  parentUserId: motherId,
  studentId: id,
});
