import i18n from '@/lib/i18n';
import { fetchApi } from './client';
import { usePagedList } from './paged-list';

/**
 * Discipline incidents: reported by the teachers and the direction, resolved
 * and removed by the direction. Mirrors
 * apps/api/src/discipline/discipline.controller.ts.
 */

export type DisciplineSeverity = 'MINOR' | 'MAJOR' | 'SUSPENSION';

export interface DisciplineIncident {
  id: string;
  studentName: string;
  type: DisciplineSeverity;
  /** A day, with the midnight of UTC. */
  occurredAt: string;
  description: string;
  sanction: string | null;
  status: 'OPEN' | 'RESOLVED';
}

export interface NewIncident {
  studentId: string;
  type: DisciplineSeverity;
  /** A day: `2026-10-15`. */
  occurredAt: string;
  description: string;
  sanction?: string;
}

/** Everything about discipline is stored in the cache under this key. */
export const DISCIPLINE_KEY = ['discipline'] as const;

export const SEVERITY_COLORS: Record<DisciplineSeverity, string> = {
  MINOR: '#b45309',
  MAJOR: '#dc2626',
  SUSPENSION: '#991b1b',
};

const SEVERITIES = Object.keys(SEVERITY_COLORS) as DisciplineSeverity[];

/** Every severity, in the language of the reader. */
export function severityOptions() {
  return SEVERITIES.map((value) => ({ value, label: i18n.t(`discipline.severity.${value}`) }));
}

/** The last ones first. */
export function useIncidents() {
  return usePagedList<DisciplineIncident>(DISCIPLINE_KEY, '/api/discipline');
}

export function createIncident(incident: NewIncident): Promise<DisciplineIncident> {
  return fetchApi('/api/discipline', { method: 'POST', body: JSON.stringify(incident) });
}

export function resolveIncident(id: string): Promise<DisciplineIncident> {
  return fetchApi(`/api/discipline/${id}/resolve`, { method: 'POST', body: '{}' });
}

export function deleteIncident(id: string): Promise<void> {
  return fetchApi(`/api/discipline/${id}`, { method: 'DELETE' });
}
