import type { DemoRequestAdmin } from '@/lib/api/admin-demo';

/** What somebody left on the public site, and that nobody has answered yet. */
export function aDemoRequest(overrides: Partial<DemoRequestAdmin> = {}): DemoRequestAdmin {
  return {
    requestId: 'r1',
    firstName: 'Lina',
    lastName: 'Trabelsi',
    email: 'lina@ecole.example',
    phone: '+216 20-111 222',
    schoolName: 'École des Oliviers',
    studentsCount: '50-200',
    message: 'Nous ouvrons en septembre.',
    locale: 'fr',
    receivedAt: '2026-12-01T08:00:00.000Z',
    status: 'NEW',
    note: null,
    statusUpdatedAt: null,
    ...overrides,
  };
}
