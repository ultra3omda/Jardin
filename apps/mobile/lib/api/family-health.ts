import { HEALTH_RECORDS_KEY, type HealthRecord } from './health';
import { usePagedList } from './paged-list';

/**
 * What the school wrote down about the health of the children of a parent, who
 * only reads it: each route gives them their own. Mirrors
 * apps/api/src/student-health/{infirmary-visits,vaccinations}.controller.ts.
 */

export type InfirmaryOutcome = 'RETURNED_TO_CLASS' | 'SENT_HOME' | 'REFERRED' | 'EMERGENCY';

export interface InfirmaryVisit {
  id: string;
  studentName: string;
  visitedAt: string;
  reason: string;
  treatment?: string | null;
  temperature?: number | null;
  outcome: InfirmaryOutcome;
}

export interface Vaccination {
  id: string;
  studentName: string;
  vaccineName: string;
  /** Days, with the midnight of UTC. */
  administeredAt: string;
  nextDueAt?: string | null;
  notes?: string | null;
}

export const useChildrenVisits = () =>
  usePagedList<InfirmaryVisit>(['infirmary-visits'], '/api/infirmary-visits');

export const useChildrenVaccinations = () =>
  usePagedList<Vaccination>(['vaccinations'], '/api/vaccinations');

export const useChildrenRecords = () =>
  usePagedList<HealthRecord>([...HEALTH_RECORDS_KEY, 'children'], '/api/health-records');
