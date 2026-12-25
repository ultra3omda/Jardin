/**
 * Anybody enters a demo school, and everybody can open its files: the API takes none from there.
 * Each screen says so, keeps what was typed, and saves it without the file.
 */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import { DEFAULT_BRAND } from '@ecole-saas/shared';
import type { JSX } from 'react';
import { Text } from 'react-native';

import SchoolLifeScreen from '@/app/(app)/life';
import ManageSettingsScreen from '@/app/(app)/manage/settings';
import NewHomeworkScreen from '@/app/(app)/pedagogy/homework/new';
import type { UserRole } from '@/lib/auth/types';
import { inBrowserWith, leaveBrowser } from '@/lib/test-utils/browser-with-a-file';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';
import { itIs } from './support/today';

jest.setTimeout(RENDER_TIMEOUT_MS);

const REFUSAL =
  "Cette école de démonstration n'accepte pas de fichiers. Dans la vôtre, vous pourrez en ajouter.";

const TODAY = '2026-10-15';
const CLASS = { id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' };
const DAY = { id: 'e1', studentId: 's1', studentName: 'Aziz Ayari', date: TODAY, meals: 'Rien' };

const listOf = (...items: object[]) => ({ items, total: items.length });
const noFile = () => refuse(403, { code: 'DEMO_TAKES_NO_FILE' });

const DEMO_SCHOOL = {
  'GET /api/classes': () => listOf(CLASS),
  'GET /api/subjects': () => listOf(),
  'GET /api/students/directory': () => listOf(),
  'GET /api/journal': () => listOf(DAY),
  'GET /api/admin/tenant/branding': () => DEFAULT_BRAND,
  'POST /api/homework': () => ({ id: 'h1' }),
  'PATCH /api/journal/e1': () => DAY,
  'PATCH /api/admin/tenant/branding': () => DEFAULT_BRAND,
  'POST /api/homework/attachment-upload-url': noFile,
  'POST /api/journal/photo-upload-url': noFile,
  'POST /api/admin/tenant/branding/upload-url': noFile,
};

interface Case {
  what: string;
  role: UserRole;
  screen: JSX.Element;
  file: File;
  /** Fills in the form around the button that sends the file. */
  before: () => Promise<void>;
  button: string;
  after: () => Promise<void>;
  saved: { route: string; body: object };
}

const CASES: Case[] = [
  {
    what: 'a homework',
    role: 'TEACHER',
    screen: <NewHomeworkScreen />,
    file: new File(['%PDF'], 'fiche.pdf', { type: 'application/pdf' }),
    before: () => type('Titre', 'Lecture'),
    button: 'Joindre un fichier',
    after: async () => {
      await type('Consigne', 'Lire la page 12.');
      await press('Créer');
    },
    saved: {
      route: 'POST /api/homework',
      body: {
        classId: 'c1',
        title: 'Lecture',
        instructions: 'Lire la page 12.',
        dueDate: '2026-10-22',
      },
    },
  },
  {
    what: 'the day of a child',
    role: 'TEACHER',
    screen: <SchoolLifeScreen />,
    file: new File(['…'], 'photo.jpg', { type: 'image/jpeg' }),
    before: async () => {
      await press('Modifier : Aziz Ayari');
      await type('Repas', 'Tout mangé');
    },
    button: 'Ajouter une photo',
    after: () => press('Enregistrer'),
    saved: { route: 'PATCH /api/journal/e1', body: { meals: 'Tout mangé' } },
  },
  {
    what: 'the look of the school',
    role: 'SCHOOL_ADMIN',
    screen: <ManageSettingsScreen />,
    file: new File(['…'], 'logo.png', { type: 'image/png' }),
    before: () => type('Couleur principale', '#123456'),
    button: 'Ajouter un logo',
    after: () => press('Enregistrer'),
    saved: { route: 'PATCH /api/admin/tenant/branding', body: { primaryColor: '#123456' } },
  },
];

beforeEach(() => itIs(`${TODAY}T08:00:00.000Z`));

afterEach(async () => {
  await close();
  leaveBrowser();
  Reflect.deleteProperty(Text.prototype, 'scrollIntoView');
});

it.each(CASES)('$what is saved without the file', async (one) => {
  inBrowserWith(one.file);
  signIn(one.role);
  const calls = fakeSchoolApi(DEMO_SCHOOL);
  await open(one.screen);

  await one.before();
  await press(one.button);
  expect(texts().join(' | ')).toContain(REFUSAL);
  await one.after();

  // Nothing else left the phone: neither the file, nor a first attempt.
  const written = calls.filter(({ route }) => !/^GET |upload-url$/.test(route));
  expect(written).toEqual([one.saved]);
});

const FAR_DOWN = CASES.filter(({ what }) => what !== 'the look of the school');

it.each(FAR_DOWN)('$what: the refusal comes into view, at the end of the form', async (one) => {
  // In a browser, a text is an element of the page.
  const scrollIntoView = jest.fn();
  Object.assign(Text.prototype, { scrollIntoView });
  inBrowserWith(one.file);
  signIn(one.role);
  fakeSchoolApi(DEMO_SCHOOL);
  await open(one.screen);

  await one.before();
  await press(one.button);

  expect(scrollIntoView.mock.contexts).toMatchObject([{ props: { children: REFUSAL } }]);
});
