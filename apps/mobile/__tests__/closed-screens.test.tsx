/** A screen that somebody opens by its address, and that is not for them, says whose it is. */
jest.mock('expo-router', () => ({
  ...jest.requireActual('@/lib/test-utils/expo-router-mock'),
  Stack: jest.requireActual('./support/fake-stack').Stack,
  Tabs: jest.requireActual('./support/fake-stack').Tabs,
}));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import AppLayout from '@/app/(app)/_layout';
import ClassesLayout from '@/app/(app)/classes/_layout';
import PedagogyLayout from '@/app/(app)/pedagogy/_layout';
import i18n from '@/lib/i18n';

import { fakeSchoolApi, signIn } from './support/fake-school-api';
import { follow } from './support/fake-stack';
import { close, open, RENDER_TIMEOUT_MS, texts } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const CONTENT = 'Son contenu';

beforeEach(() => {
  fakeSchoolApi({ 'GET /api/notifications/unread-count': () => ({ count: 0 }) });
});
afterEach(async () => {
  await close();
  await i18n.changeLanguage('fr');
});

/** What is read at this address, the bar at the bottom left out. */
async function openAt(name: string, Layout = AppLayout) {
  follow(name);
  await open(<Layout />);
  return texts();
}

describe('A tab or a page of the families', () => {
  it('opens to those it is for', async () => {
    signIn('PARENT');

    expect(await openAt('parent/homework')).toContain(CONTENT);
  });

  it.each([
    ['TEACHER', 'parent/homework', 'Cet écran est réservé aux parents.'],
    ['STAFF', 'life', 'Cet écran est réservé à la direction, aux enseignants et aux parents.'],
    ['SCHOOL_ADMIN', 'commercial', "Cet écran est réservé à l'équipe de Klasso."],
    ['PARENT', 'classes', "Cet écran est réservé à l'équipe de l'école."],
  ] as const)('tells %s whose %s is', async (role, name, whose) => {
    signIn(role);

    const read = await openAt(name);

    expect(read).toEqual(expect.arrayContaining(['Accès réservé', whose]));
    expect(read).not.toContain(CONTENT);
  });

  it('tells someone without a school that it belongs to one', async () => {
    signIn('COMMERCIAL', null);

    expect(await openAt('students')).toContain(
      "Les écrans d'une école s'ouvrent avec un compte de cette école.",
    );
  });

  it('says it in Arabic', async () => {
    await i18n.changeLanguage('ar');
    signIn('TEACHER');

    expect(await openAt('parent/homework')).toEqual(
      expect.arrayContaining(['دخول محدود', 'هذه الصفحة مخصّصة للأولياء.']),
    );
  });
});

describe('A page over a list', () => {
  it('keeps its title above what it says', async () => {
    signIn('PARENT');

    expect(await openAt('homework/index', PedagogyLayout)).toEqual([
      'Devoirs',
      'Accès réservé',
      'Cet écran est réservé à la direction et aux enseignants.',
    ]);
  });

  it('speaks of the educators in a nursery', async () => {
    signIn('STAFF', { type: 'KINDERGARTEN' });

    expect(await openAt('schedule', ClassesLayout)).toContain(
      'Cet écran est réservé aux animateurs.',
    );
  });

  it.each([
    ['TEACHER', "Faire l'appel"],
    ['STAFF', 'Absences et présences'],
  ] as const)(
    'opens the roll call to %s, under the name of what they do there',
    async (role, title) => {
      signIn(role);

      expect(await openAt('attendance/[id]', ClassesLayout)).toEqual([title, CONTENT]);
    },
  );

  it('tells a nursery that it has no use for the assessments', async () => {
    signIn('TEACHER', { type: 'KINDERGARTEN' });

    expect(await openAt('evaluations/index', PedagogyLayout)).toContain(
      "Un jardin d'enfants n'utilise pas cet écran.",
    );
  });
});
