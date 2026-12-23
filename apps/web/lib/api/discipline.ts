import { apiDelete, apiGet, apiPatch, apiPost } from './http';
import type { Page } from './page';

/**
 * Discipline incidents: reported by the teachers and the direction, changed by
 * the direction, read by the parents of the child. Mirrors
 * apps/api/src/discipline/discipline.controller.ts.
 */
const BASE = '/api/discipline';

/** Everything about discipline is stored in the cache under this key. */
export const DISCIPLINE_KEY = ['discipline'] as const;

export type DisciplineSeverity = 'MINOR' | 'MAJOR' | 'SUSPENSION';
export type IncidentStatus = 'OPEN' | 'RESOLVED';

export const SEVERITY_LABELS: Record<DisciplineSeverity, string> = {
  MINOR: 'Mineur',
  MAJOR: 'Majeur',
  SUSPENSION: 'Suspension',
};

export interface DisciplineIncident {
  id: string;
  studentId: string;
  studentName: string;
  classId: string | null;
  type: DisciplineSeverity;
  /** A day, with the midnight of UTC. */
  occurredAt: string;
  description: string;
  sanction: string | null;
  status: IncidentStatus;
  resolutionNote: string | null;
  resolvedAt: string | null;
  reportedById: string;
  resolvedById: string | null;
  createdAt: string;
  updatedAt: string;
}

/** The two counts are those of the whole school, whatever the page and the status asked for. */
export interface IncidentPage extends Page<DisciplineIncident> {
  openCount: number;
  resolvedCount: number;
}

export interface IncidentFilters {
  status?: IncidentStatus | '';
  page: number;
  pageSize: number;
}

export interface IncidentInput {
  studentId: string;
  type: DisciplineSeverity;
  /** A day: `2026-10-15`. */
  occurredAt: string;
  description: string;
  /** In a correction, `null` takes it away. */
  sanction?: string | null;
}

/** The last ones first; for a parent, those of their children. */
export function listDiscipline(
  token: string,
  { status, page, pageSize }: IncidentFilters,
): Promise<IncidentPage> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status) query.set('status', status);
  return apiGet(`${BASE}?${query}`, token);
}

export const createIncident = (token: string, input: IncidentInput) =>
  apiPost<DisciplineIncident>(BASE, token, input);

export const updateIncident = (token: string, id: string, changes: Partial<IncidentInput>) =>
  apiPatch<DisciplineIncident>(`${BASE}/${id}`, token, changes);

export const resolveIncident = (token: string, id: string) =>
  apiPost<DisciplineIncident>(`${BASE}/${id}/resolve`, token, {});

export const deleteIncident = (token: string, id: string) => apiDelete(`${BASE}/${id}`, token);
