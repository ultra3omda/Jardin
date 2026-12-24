import { screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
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
    'GET /api/students/my-children': () => [],
    'GET /api/students/directory': EMPTY,
    'GET /api/classes': EMPTY,
    'GET /api/journal': EMPTY,
    'GET /api/security-incidents': EMPTY,
  });
  renderScreen(<DashboardPage />, locale);
  await waitFor(() => expect(screen.queryAllByRole('status')).toEqual([]));
}

/** What the figures say when they are heard, and where the panels lead. */
const linksRead = () =>
  screen
    .getAllByRole('link')
    .map((link) => (link.getAttribute('aria-label') ?? link.textContent ?? '').replace(/\s/g, ' '));

afterEach(closeSchool);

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
    'Dashboard',
    ['Students: 14, 2 classes', 'Attendance today: 92%, Roll call taken in 1 class out of 2'],
  ],
  [
    'es',
    'SCHOOL_ADMIN',
    'KINDERGARTEN',
    'Panel de control',
    ['Niños: 14, 2 grupos', 'Niños presentes: 11, de 14 niños'],
  ],
  [
    'en',
    'STAFF',
    'PRIMARY_SCHOOL',
    'Hello, Test.',
    ['Meals booked: 48, for today', 'View all incidents'],
  ],
  [
    'es',
    'TEACHER',
    'PRIMARY_SCHOOL',
    'Hola, Test.',
    ['Mis alumnos: 14, 2 clases', 'Evaluaciones por corregir: 2, Faltan notas'],
  ],
  [
    'en',
    'TEACHER',
    'KINDERGARTEN',
    'Hello, Test.',
    ['Children in my groups: 14, 2 groups', 'View the journal'],
  ],
])('reads in %s for a %s of a %s', async (locale, role, school, title, links) => {
  await openIn(locale, role, school);

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title);
  expect(linksRead()).toEqual(expect.arrayContaining(links));
});
