/** Leaving a page of the phone by its arrow, a gesture or "Annuler" loses nothing by mistake. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { DEFAULT_BRAND } from '@ecole-saas/shared';
import type { ReactElement } from 'react';

import AttendanceScreen from '@/app/(app)/classes/attendance/[id]';
import NewOrganizationScreen from '@/app/(app)/commercial/new';
import ManageObservationsScreen from '@/app/(app)/manage/observations';
import ManageSettingsScreen from '@/app/(app)/manage/settings';
import GradeEntryScreen from '@/app/(app)/pedagogy/evaluations/[id]';
import NewEvaluationScreen from '@/app/(app)/pedagogy/evaluations/new';
import NewHomeworkScreen from '@/app/(app)/pedagogy/homework/new';
import EditStudentScreen from '@/app/(app)/students/edit/[id]';
import NewStudentScreen from '@/app/(app)/students/new';
import type { AuthUser } from '@/lib/auth/types';
import { goBack, navigation } from '@/lib/test-utils/exits';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import type { Screen } from '@/lib/test-utils/render';
import { TEACHER } from '@/lib/test-utils/sessions';
import { SALES_AGENT } from './support/an-organization';
import { backToFrench, DIRECTION, listOf, openFor, type Routes } from './support/in-language';

jest.setTimeout(60_000);

const QUESTION = 'Quitter sans enregistrer ?';

const LINA = { id: 'lina', studentId: 'lina', firstName: 'Lina', lastName: 'Ben Ali' };
const CP_A = { id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' };
const ROLL_CALL = {
  classId: 'c1',
  className: 'CP-A',
  date: '2026-10-15',
  lastSaved: null,
  lines: [{ ...LINA, status: null, notes: null, recordedIn: null }],
};
const MARKS = {
  evaluation: { id: 'e1', title: 'Dictée 4', maxScore: 20, className: 'CP-A', gradeCount: 0 },
  grades: [],
  pupils: [{ ...LINA, leftClass: false }],
  canEdit: true,
};
const FILE = { ...LINA, dateOfBirth: '2018-09-15', sex: 'F', enrollmentDate: '2024-09-01' };

const LISTS: Routes = Object.fromEntries(
  ['classes', 'subjects', 'grade-periods', 'users/parents'].map((list) => [
    `GET /api/${list}`,
    () => listOf(...(list === 'classes' ? [CP_A] : [])),
  ]),
);

interface FormPage {
  page: ReactElement;
  /** What the page is about. */
  id?: string;
  user?: AuthUser;
  routes?: Routes;
  fillIn: (screen: Screen) => Promise<void>;
}

const PAGES: Record<string, FormPage> = {
  'the roll call': {
    page: <AttendanceScreen />,
    id: 'c1',
    routes: { 'GET /api/attendance/sheet': () => json(200, ROLL_CALL) },
    // A touch on the chip of a pupil moves them to the next status.
    fillIn: (screen) => screen.press('Lina Ben Ali : Présent'),
  },
  'the marks of a test': {
    page: <GradeEntryScreen />,
    id: 'e1',
    routes: { 'GET /api/evaluations/e1': () => json(200, MARKS) },
    fillIn: (screen) => screen.type('Note de Lina Ben Ali', '12'),
  },
  'a new test': {
    page: <NewEvaluationScreen />,
    fillIn: (screen) => screen.type('Titre', 'Dictée 5'),
  },
  'a new homework': {
    page: <NewHomeworkScreen />,
    fillIn: (screen) => screen.type('Titre', 'Lecture'),
  },
  'an observation': {
    page: <ManageObservationsScreen />,
    routes: {
      'GET /api/observations/feed': () => listOf(),
      'GET /api/students/directory': () => listOf(),
    },
    fillIn: (screen) => screen.type('Titre', 'Compte jusqu’à dix'),
  },
  'a new pupil': {
    page: <NewStudentScreen />,
    user: DIRECTION,
    fillIn: (screen) => screen.type('Prénom', 'Adam'),
  },
  'the file of a pupil': {
    page: <EditStudentScreen />,
    id: 'lina',
    user: DIRECTION,
    routes: { 'GET /api/students/lina': () => json(200, FILE) },
    fillIn: (screen) => screen.type('Ville', 'Sousse'),
  },
  'a new school': {
    page: <NewOrganizationScreen />,
    user: SALES_AGENT,
    fillIn: (screen) => screen.type("Nom de l'établissement", 'Les Jasmins'),
  },
  'the look of the school': {
    page: <ManageSettingsScreen />,
    user: DIRECTION,
    routes: { 'GET /api/admin/tenant/branding': () => json(200, DEFAULT_BRAND) },
    fillIn: (screen) => screen.type('Couleur principale', '#112233'),
  },
};

async function openPage({ page, id = '', user = TEACHER, routes = {} }: FormPage) {
  visit('/', { id });
  return openFor({ language: 'fr', user }, page, { ...LISTS, ...routes });
}

afterEach(async () => {
  await backToFrench();
  jest.clearAllMocks();
});

describe.each(Object.entries(PAGES))('%s', (_what, form) => {
  it('is left at once as long as nothing was changed on it', async () => {
    const screen = await openPage(form);

    await screen.run(goBack);

    expect(navigation.dispatch).toHaveBeenCalledTimes(1);
    expect(screen.shows(QUESTION)).toBe(false);
  });

  it('asks before what was typed on it is lost', async () => {
    const screen = await openPage(form);
    await form.fillIn(screen);

    await screen.run(goBack);
    expect(screen.shows(QUESTION)).toBe(true);
    expect(navigation.dispatch).not.toHaveBeenCalled();

    await screen.press('Quitter sans enregistrer');
    expect(navigation.dispatch).toHaveBeenCalledTimes(1);
  });
});
