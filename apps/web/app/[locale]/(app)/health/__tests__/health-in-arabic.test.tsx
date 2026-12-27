import { vi } from 'vitest';

import type { HealthRecord, InfirmaryVisit, Vaccination } from '@/lib/api/health';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openFromMenu, openWindow, sendAsItIs } from '@/lib/test-utils/without-words';
import { OUTCOMES } from '@/lib/validation/health.schemas';
import { HealthRecordsSection } from '@/components/health/health-records-section';
import { VaccinationsSection } from '@/components/health/vaccinations-section';

import HealthPage from '../page';

// The tab that is shown is in the address.
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const ENTRY = { studentId: 's1', studentName: 'لينا بن علي', createdAt: '', updatedAt: '' };

const VISIT: InfirmaryVisit = {
  ...ENTRY,
  id: 'v1',
  visitedAt: '2026-10-14T08:15:00.000Z',
  reason: 'سقوط في الساحة',
  treatment: 'تنظيف الجرح',
  temperature: 37.5,
  outcome: 'RETURNED_TO_CLASS',
  recordedById: 'u1',
};
const VACCINE: Vaccination = {
  ...ENTRY,
  id: 'c1',
  vaccineName: 'الحصبة',
  administeredAt: '2026-01-05',
  nextDueAt: '2027-01-05',
  notes: null,
  recordedById: 'u1',
};
const RECORD: HealthRecord = {
  ...ENTRY,
  id: 'r1',
  bloodType: '+',
  allergies: 'الفول السوداني',
  chronicConditions: 'ربو خفيف',
  medications: 'بخاخ عند الحاجة',
  dietaryRestrictions: 'دون لحم خنزير',
  doctorName: 'الدكتور منصور',
  doctorPhone: '+216 71 000 000',
  emergencyContactName: 'فاطمة',
  emergencyContactPhone: '+216 20 000 000',
  notes: null,
  updatedById: 'u1',
};

const visits = OUTCOMES.map((outcome) => ({ ...VISIT, id: outcome, outcome }));
const staff = {
  role: 'STAFF',
  routes: {
    '/api/infirmary-visits': () => ({ items: visits, total: 60 }),
    '/api/vaccinations': () => ({
      items: [VACCINE, { ...VACCINE, id: 'c2', nextDueAt: null }],
      total: 2,
    }),
    '/api/health-records': () => ({ items: [RECORD], total: 1 }),
  },
} as const;
const infirmary = { ...staff, page: () => <HealthPage /> };
const vaccinations = { ...staff, page: () => <VaccinationsSection canManage /> };
const records = { ...staff, page: () => <HealthRecordsSection canManage /> };

readsInArabic('The infirmary, a visit about to be removed', {
  ...infirmary,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A visit to the infirmary being corrected', {
  ...infirmary,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('A visit to the infirmary, sent without anything', {
  ...infirmary,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('The vaccinations, one about to be removed', {
  ...vaccinations,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A vaccination being corrected', {
  ...vaccinations,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('A vaccination, sent without anything', {
  ...vaccinations,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('The health records, one about to be removed', {
  ...records,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A health record being corrected', {
  ...records,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('A health record, sent without anything', {
  ...records,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('What a parent reads of the health of their children', {
  ...infirmary,
  role: 'PARENT',
});

readsInArabic('The health of the pupils, closed to a teacher', { ...infirmary, role: 'TEACHER' });
