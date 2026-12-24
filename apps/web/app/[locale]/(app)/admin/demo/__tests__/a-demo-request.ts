import type { DemoRequestAdmin } from '@/lib/api/admin-demo';

/** What somebody left on the public site, and that nobody has answered yet. */
export function aDemoRequest(overrides: Partial<DemoRequestAdmin> = {}): DemoRequestAdmin {
  return {
    requestId: 'r1',
    email: 'lina@ecole.example',
    schoolName: 'École des Oliviers',
    studentsCount: 120,
    locale: 'fr',
    receivedAt: '2026-12-01T08:00:00.000Z',
    status: 'NEW',
    note: null,
    statusUpdatedAt: null,
    ...overrides,
  };
}
