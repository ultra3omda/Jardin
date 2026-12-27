import { vi } from 'vitest';

import { DrillsSection } from '@/components/security/drills-section';
import { VisitorsSection } from '@/components/security/visitors-section';
import type { SafetyDrill, SecurityIncident, VisitorLog } from '@/lib/api/security';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openFromMenu, openWindow, sendAsItIs } from '@/lib/test-utils/without-words';
import { DRILL_TYPES, INCIDENT_TYPES, SEVERITIES } from '@/lib/validation/security.schemas';

import SecurityPage from '../page';

// The tab that is shown is in the address.
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const THEFT: SecurityIncident = {
  id: 'i1',
  type: 'THEFT',
  severity: 'LOW',
  location: 'الساحة',
  occurredAt: '2026-10-14T08:15:00.000Z',
  description: 'سُرقت دراجة.',
  status: 'OPEN',
  resolutionNote: null,
  resolvedAt: null,
  reportedById: 'u1',
  resolvedById: null,
  createdAt: '',
  updatedAt: '',
};
const VISIT: VisitorLog = {
  id: 'v1',
  visitorName: 'السيدة الغربي',
  reason: 'موعد مع الإدارة',
  checkInAt: '2026-10-14T08:15:00.000Z',
  checkOutAt: '2026-10-14T09:00:00.000Z',
  badgeNumber: '142',
  recordedById: 'u1',
  createdAt: '',
  updatedAt: '',
};
const DRILL: SafetyDrill = {
  id: 'd1',
  type: 'FIRE',
  conductedAt: '2026-10-14T08:15:00.000Z',
  durationMin: 12,
  notes: 'إخلاء كامل',
  recordedById: 'u1',
  createdAt: '',
  updatedAt: '',
};

const incidents = INCIDENT_TYPES.map((type, i) => ({
  ...THEFT,
  id: type,
  type,
  severity: SEVERITIES[i % SEVERITIES.length],
  status: i % 2 ? 'RESOLVED' : 'OPEN',
}));
const direction = {
  role: 'SCHOOL_ADMIN',
  routes: {
    '/api/security-incidents': () => ({ items: incidents, total: 60 }),
    '/api/visitor-logs': () => ({
      items: [VISIT, { ...VISIT, id: 'v2', reason: null, checkOutAt: null, badgeNumber: null }],
      total: 2,
    }),
    '/api/safety-drills': () => ({
      items: DRILL_TYPES.map((type) => ({ ...DRILL, id: type, type })),
      total: 4,
    }),
  },
} as const;
const register = { ...direction, page: () => <SecurityPage /> };
const visitors = { ...direction, page: () => <VisitorsSection /> };
const drills = { ...direction, page: () => <DrillsSection /> };

readsInArabic('The incidents, one that is still open about to be removed', {
  ...register,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('An incident being corrected', {
  ...register,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('An incident to report, sent without anything', {
  ...register,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('The visitors, a visit about to be removed', {
  ...visitors,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A visit being corrected', {
  ...visitors,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('A visitor to record, sent without anything', {
  ...visitors,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('The drills, one about to be removed', {
  ...drills,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A drill being corrected', {
  ...drills,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('A drill to record, sent without anything', {
  ...drills,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('The safety registers, closed to a teacher', { ...register, role: 'TEACHER' });
