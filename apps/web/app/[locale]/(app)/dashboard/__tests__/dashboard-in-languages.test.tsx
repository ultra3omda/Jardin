import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { Locale } from '@/i18n';
import { closeSchool, pupil, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { TenantType, UserRole } from '@/lib/auth/types';
import { FULL_DAY } from '@/lib/dashboard/__tests__/an-overview';

import DashboardPage from '../page';

const EMPTY = () => ({ items: [], total: 0 });

async function openIn(locale: Locale, role: UserRole, school: TenantType): Promise<void> {
  signIn(role);
  inSchoolOf(school);
  fakeSchoolRoutes({
    'GET /api/dashboard/overview': () => FULL_DAY,
    'GET /api/students/my-children': () => [{ ...pupil('s1', 'Sami', 'Gharbi'), className: null }],
    'GET /api/students/directory': EMPTY,
    'GET /api/classes': EMPTY,
    'GET /api/journal': EMPTY,
    'GET /api/security-incidents': EMPTY,
  });
  renderScreen(<DashboardPage />, locale);
  await waitFor(() => expect(screen.queryAllByRole('status')).toEqual([]));
}

/** A number and its unit are kept together by a space that cannot be cut: read as a plain one. */
const plain = (text: string) => text.replace(/\s/g, ' ');

// The greeting follows the hour of the school: it is always ten in the morning here.
beforeEach(() => void vi.setSystemTime(new Date('2026-12-23T09:00:00Z')));
afterEach(() => {
  vi.useRealTimers();
  closeSchool();
});

/** Arabic is read whole in `dashboard-in-arabic.test.tsx`. */
it.each<[Locale, UserRole, TenantType, string, string[]]>([
  [
    'fr',
    'TEACHER',
    'PRIMARY_SCHOOL',
    'Bonjour, Test.',
    [
      'Mes élèves : 14, 2 classes',
      'Évaluations à noter : 2, Il y manque des notes',
      "Faire l'appel",
    ],
  ],
  [
    'en',
    'SCHOOL_ADMIN',
    'PRIMARY_SCHOOL',
    'Good morning, Test.',
    ['Students: 14, 2 classes', 'Attendance today: 92%, Roll call taken in 1 class out of 2'],
  ],
  [
    'es',
    'SCHOOL_ADMIN',
    'KINDERGARTEN',
    'Buenos días, Test.',
    ['Niños: 14, 2 grupos', 'Niños presentes: 11, de 14 niños'],
  ],
  [
    'en',
    'STAFF',
    'PRIMARY_SCHOOL',
    'Good morning, Test.',
    ['Meals booked: 48, for today', 'View all incidents'],
  ],
  [
    'es',
    'TEACHER',
    'PRIMARY_SCHOOL',
    'Buenos días, Test.',
    ['Mis alumnos: 14, 2 clases', 'Evaluaciones por corregir: 2, Faltan notas'],
  ],
  ['fr', 'TEACHER', 'KINDERGARTEN', 'Bonjour, Test.', ['Enfants de mes groupes : 14, 2 groupes']],
  [
    'en',
    'TEACHER',
    'KINDERGARTEN',
    'Good morning, Test.',
    ['Children in my groups: 14, 2 groups', 'View the journal'],
  ],
  [
    'en',
    'PARENT',
    'PRIMARY_SCHOOL',
    'Good morning, Test.',
    [
      'New marks: 3, In the last 14 days',
      'Left to pay: TND 1,250.500, including 1 overdue',
      'View the invoices to pay',
    ],
  ],
  [
    'es',
    'PARENT',
    'KINDERGARTEN',
    'Sami hoy',
    ['Asistencia: 11 de 14, niños presentes', 'Ver el diario'],
  ],
])('reads in %s for a %s of a %s', async (locale, role, school, title, links) => {
  await openIn(locale, role, school);

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title);
  // The cards as they are heard, and where the panels lead.
  for (const link of links) {
    expect(screen.getByRole('link', { name: (name) => plain(name) === link })).toBeInTheDocument();
  }
});

it.each([
  ['en', 'PRIMARY_SCHOOL', 'No class'],
  ['es', 'KINDERGARTEN', 'Sin grupo'],
] as const)('tells a parent in %s that a child has no class yet', async (locale, school, words) => {
  await openIn(locale, 'PARENT', school);

  expect(screen.getByRole('link', { name: /Sami Gharbi/ })).toHaveTextContent(words);
});
