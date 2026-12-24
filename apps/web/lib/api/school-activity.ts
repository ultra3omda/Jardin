import type { UserRole } from '@/lib/auth/types';

import { apiGet } from './http';
import { withQuery } from './query-string';

const BASE = '/api/audit';
const PAGE_SIZE = 25;

export interface ActivityPerson {
  id: string;
  name: string;
  role: UserRole;
}

/** One thing that was done at the school. */
export interface SchoolActivity {
  id: string;
  action: string;
  resource: string;
  /** Null when Klasso did it. */
  actor: ActivityPerson | null;
  /** Never given for a parent. */
  ip: string | null;
  details: Record<string, unknown>;
  /** How long the lists that the API shortened were, by the way to them. */
  listLengths: Record<string, number>;
  createdAt: string;
}

export interface SchoolActivityPage {
  items: SchoolActivity[];
  /** What the ids of the details are called, for those the school knows. */
  names: Record<string, string>;
  total: number;
  page: number;
  pageSize: number;
}

/** Empty for what is not asked. */
export interface ActivityFilters {
  personId: string;
  /** One action, or what several begin with: `student.`. */
  action: string;
  /** `YYYY-MM-DD`, at the school. */
  from: string;
  to: string;
}

export const listActivity = (token: string, query: ActivityFilters & { page: number }) =>
  apiGet<SchoolActivityPage>(withQuery(BASE, { ...query, pageSize: PAGE_SIZE }), token);

/** Those who did something, by last name. */
export const listActivityPeople = (token: string) =>
  apiGet<ActivityPerson[]>(`${BASE}/people`, token);
