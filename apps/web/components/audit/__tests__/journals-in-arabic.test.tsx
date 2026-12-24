import { screen, within } from '@testing-library/react';
import { describe } from 'vitest';

import AdminAuditPage from '@/app/[locale]/(app)/admin/audit/page';
import ActivityPage from '@/app/[locale]/(app)/settings/activity/page';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

const PUPIL = 'a'.repeat(24);
const CLASS_A = 'b'.repeat(24);
const DIRECTOR = { id: 'd'.repeat(24), name: 'ريم الغربي', role: 'SCHOOL_ADMIN' };
const TEACHER = { id: 'e'.repeat(24), name: 'سامي الجزيري', role: 'TEACHER' };

const DETAILS = {
  studentId: PUPIL,
  fields: ['status', 'medicalNotes'],
  values: { status: { from: null, to: 'ACTIVE' } },
  moves: [{ fromClassId: CLASS_A, to: 'GRADUATED', studentIds: [PUPIL] }],
};
const pageOf = (items: unknown[]) => ({ items, total: 60, page: 1, pageSize: 25 });

const line = (id: string, action: string, overrides = {}) => ({
  id,
  action,
  actor: DIRECTOR,
  ip: '192.0.2.7',
  details: DETAILS,
  listLengths: { 'moves.0.studentIds': 12, moves: 3 },
  createdAt: '2026-10-05T07:30:00.000Z',
  ...overrides,
});

describe('The journals', () => {
  readsInArabic('the activity journal of a school', {
    role: 'SCHOOL_ADMIN',
    page: () => <ActivityPage />,
    routes: {
      '/api/audit': () => ({
        ...pageOf([
          line('1', 'student.updated'),
          line('2', 'student.exported', { actor: TEACHER, details: { count: 12 } }),
          line('3', 'import.completed', { actor: null, details: { entity: 'bus-routes' } }),
        ]),
        names: { [PUPIL]: 'لينا حداد', [CLASS_A]: 'السنة الأولى' },
      }),
      '/api/audit/people': () => [DIRECTOR, TEACHER],
    },
    open: async (user) => {
      const [first] = within(await screen.findByRole('table')).getAllByRole('button');
      await user.click(first);
    },
  });

  readsInArabic('the audit log of the platform', {
    role: 'SUPER_ADMIN',
    page: () => <AdminAuditPage />,
    inKindergarten: false,
    routes: {
      '/api/admin/audit': () =>
        pageOf([
          {
            id: 'e1',
            action: 'admin.tenant.created',
            resource: 'tenant',
            tenantId: 'f'.repeat(24),
            tenantName: 'مدرسة النور',
            isDemo: true,
            userEmail: '1@2.3',
            ip: '192.0.2.7',
            metadata: {},
            listLengths: {},
            createdAt: '2026-10-05T07:30:00.000Z',
          },
        ]),
      '/api/admin/tenants': () => [{ id: 'f'.repeat(24), name: 'مدرسة النور' }],
    },
  });
});
