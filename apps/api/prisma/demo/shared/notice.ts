/** What the files that write notifications have in common. */
import type { AnnouncementAudience, Prisma } from '@prisma/client';

import { fromDateColumn, writtenDay } from '../../../src/attendance/classroom/calendar-day';
import { DEMO_PARENT, type DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';

export type Notice = Pick<RowOf<'Notification'>, 'type' | 'title' | 'body'> & {
  /** The account it is for. */
  to: string;
  /** What it comes from. */
  about: string;
  data: Prisma.InputJsonObject;
  at: Date;
  /** When it is not said, the notifications of the last two school days wait for their reader. */
  readAt?: Date | null;
};

export interface Told {
  school: DemoSchool;
  rows: SchoolRows;
  nameOf(userId: string): string;
}

/** Reads what the school holds, and says who was told of it. */
export type NoticeReader = (told: Told) => Notice[];

/** The four accounts of the demo buttons, and the announcements that are meant for them. */
export function demoAccounts(school: DemoSchool): {
  id: string;
  name: string;
  audience?: AnnouncementAudience;
}[] {
  const keys: [key: string, audience?: AnnouncementAudience][] = [
    ['admin'],
    [school.classes[0].teacher, 'TEACHERS'],
    ['staff', 'STAFF'],
    [DEMO_PARENT, 'PARENTS'],
  ];
  return keys.map(([key, audience]) => ({
    id: school.accountId(key),
    name: school.nameOf(key),
    audience,
  }));
}

export const asDate = (value: Date | string | null | undefined): Date => new Date(value ?? 0);
export const dayOf = (value: Date | string): string => writtenDay(fromDateColumn(asDate(value)));

export function latest<T>(rows: T[], when: (row: T) => Date | string | undefined): T[] {
  return [...rows]
    .sort((a, b) => asDate(when(b)).getTime() - asDate(when(a)).getTime())
    .slice(0, 1);
}
