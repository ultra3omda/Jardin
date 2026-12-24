/** What a page of the demo is: who opens it, what it reads and what it must show. */
import { isoDateIn } from '@ecole-saas/shared';
import { type TenantType, UserRole } from '@prisma/client';

import { DEMO_TIME_ZONE, type DemoClock } from '../../prisma/demo/demo-clock';

export type Row = Record<string, unknown>;

export interface DemoPage {
  page: string;
  roles: UserRole[];
  /** The kind of school that has it; both when it is left out. */
  only?: TenantType;
  path: string;
  /** Where the rows are in the answer: `items` or the answer itself by default. */
  rowsIn?: string;
  /** The answer is one thing, not a list. */
  isOneThing?: boolean;
  shows?: (rows: Row[]) => boolean;
}

export interface Visit {
  clock: DemoClock;
  /** A class of the visitor, or of a child of theirs. */
  classId: string;
  conversationId: string;
}

const { PARENT, SCHOOL_ADMIN, STAFF, TEACHER } = UserRole;
export const TEAM = [SCHOOL_ADMIN, TEACHER, STAFF];
export const EVERYBODY = [...TEAM, PARENT];
export const CLASSROOM = [SCHOOL_ADMIN, TEACHER, PARENT];
export const CARE = [SCHOOL_ADMIN, STAFF, PARENT];
export const OFFICE = [SCHOOL_ADMIN, STAFF];
export const DIRECTION = [SCHOOL_ADMIN];

/** In days, around today. */
export const LATELY = 15;
export const SOON = 21;
export const THIS_WEEK = 7;

/** The day of an instant in the school. */
export const on = (value: unknown): string => isoDateIn(DEMO_TIME_ZONE, new Date(String(value)));
export const all = (rows: Row[], test: (row: Row) => boolean): boolean =>
  rows.length > 0 && rows.every(test);
