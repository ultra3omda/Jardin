import i18n from '@/lib/i18n';
import { fetchApi } from './client';
import { usePagedList } from './use-paged-list';

/**
 * Sécurité : incidents, registre des visiteurs, exercices. Admin / personnel.
 * Miroir de apps/api/src/security/*.controller.ts.
 */
export type IncidentStatus = 'OPEN' | 'RESOLVED';
export type SecurityIncidentType = 'INTRUSION' | 'THEFT' | 'INJURY' | 'FIRE' | 'OTHER';
export type SecuritySeverity = 'LOW' | 'MEDIUM' | 'HIGH';
export type DrillType = 'FIRE' | 'EARTHQUAKE' | 'LOCKDOWN' | 'OTHER';

const INCIDENT_TYPES: SecurityIncidentType[] = ['INTRUSION', 'THEFT', 'INJURY', 'FIRE', 'OTHER'];
const SEVERITIES: SecuritySeverity[] = ['LOW', 'MEDIUM', 'HIGH'];
const DRILL_TYPES: DrillType[] = ['FIRE', 'EARTHQUAKE', 'LOCKDOWN', 'OTHER'];

export const SEVERITY_COLOR: Record<SecuritySeverity, string> = {
  LOW: '#f59e0b',
  MEDIUM: '#f97316',
  HIGH: '#ef4444',
};

/** The choices of the forms, in the language of the reader. */
export function incidentTypes() {
  return INCIDENT_TYPES.map((value) => ({ value, label: i18n.t(`security.types.${value}`) }));
}
export function severities() {
  return SEVERITIES.map((value) => ({ value, label: i18n.t(`security.severities.${value}`) }));
}
export function drillTypes() {
  return DRILL_TYPES.map((value) => ({ value, label: i18n.t(`security.drillTypes.${value}`) }));
}

// ─── Incidents ────────────────────────────────────────────────────────────────
export interface SecurityIncident {
  id: string;
  type: SecurityIncidentType;
  severity: SecuritySeverity;
  location: string | null;
  occurredAt: string;
  description: string;
  status: IncidentStatus;
  createdAt: string;
}
export interface CreateSecurityIncidentInput {
  type: SecurityIncidentType;
  severity?: SecuritySeverity;
  location?: string;
  occurredAt: string;
  description: string;
}

export const SECURITY_INCIDENTS_KEY = ['security', 'incidents'] as const;
/** The latest first; searched by place and description. */
export function useSecurityIncidents() {
  return usePagedList<SecurityIncident>(SECURITY_INCIDENTS_KEY, '/api/security-incidents');
}
export function createSecurityIncident(
  input: CreateSecurityIncidentInput,
): Promise<SecurityIncident> {
  return fetchApi('/api/security-incidents', { method: 'POST', body: JSON.stringify(input) });
}
export function resolveSecurityIncident(
  id: string,
  resolutionNote?: string,
): Promise<SecurityIncident> {
  return fetchApi(`/api/security-incidents/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ resolutionNote }),
  });
}
export function deleteSecurityIncident(id: string): Promise<void> {
  return fetchApi(`/api/security-incidents/${id}`, { method: 'DELETE' });
}

// ─── Visiteurs ──────────────────────────────────────────────────────────────
export interface VisitorLog {
  id: string;
  visitorName: string;
  reason: string | null;
  checkInAt: string;
  checkOutAt: string | null;
  badgeNumber: string | null;
  createdAt: string;
}
export interface CreateVisitorLogInput {
  visitorName: string;
  reason?: string;
  checkInAt: string;
  badgeNumber?: string;
}

export const VISITOR_LOGS_KEY = ['security', 'visitors'] as const;
/** The latest first; searched by name, reason and badge. */
export function useVisitorLogs() {
  return usePagedList<VisitorLog>(VISITOR_LOGS_KEY, '/api/visitor-logs');
}
export function createVisitorLog(input: CreateVisitorLogInput): Promise<VisitorLog> {
  return fetchApi('/api/visitor-logs', { method: 'POST', body: JSON.stringify(input) });
}
export function deleteVisitorLog(id: string): Promise<void> {
  return fetchApi(`/api/visitor-logs/${id}`, { method: 'DELETE' });
}

// ─── Exercices ──────────────────────────────────────────────────────────────
export interface SafetyDrill {
  id: string;
  type: DrillType;
  conductedAt: string;
  durationMin: number | null;
  notes: string | null;
  createdAt: string;
}
export interface CreateSafetyDrillInput {
  type: DrillType;
  conductedAt: string;
  durationMin?: number;
  notes?: string;
}

export const SAFETY_DRILLS_KEY = ['security', 'drills'] as const;
/** The latest first. */
export function useSafetyDrills() {
  return usePagedList<SafetyDrill>(SAFETY_DRILLS_KEY, '/api/safety-drills');
}
export function createSafetyDrill(input: CreateSafetyDrillInput): Promise<SafetyDrill> {
  return fetchApi('/api/safety-drills', { method: 'POST', body: JSON.stringify(input) });
}
export function deleteSafetyDrill(id: string): Promise<void> {
  return fetchApi(`/api/safety-drills/${id}`, { method: 'DELETE' });
}
