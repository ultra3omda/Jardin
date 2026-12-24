/** On the file of a pupil: who their parents are to the school, and how to reach them. */
import { Linking } from 'react-native';

import StudentDetailScreen from '@/app/(app)/students/[id]';
import { navigation } from '@/lib/test-utils/exits';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import {
  appears,
  buttonNames,
  close,
  isWaiting,
  open,
  press,
  RENDER_TIMEOUT_MS,
  texts,
  touch,
} from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));

const ALI = {
  id: 's1',
  firstName: 'Ali',
  lastName: 'Zouari',
  dateOfBirth: '2018-09-15',
  sex: 'M',
  classroom: 'CP-A',
  enrollmentDate: '2024-09-01',
  status: 'ACTIVE',
  archivedAt: null,
};

function parent(id: string, firstName: string, about: object = {}, link: object = {}) {
  return {
    id: `link-${id}`,
    parentUserId: id,
    relationType: 'MOTHER',
    isPrimaryContact: false,
    parent: { id, firstName, lastName: 'Zouari', isActive: true, ...about },
    ...link,
  };
}

const MOTHER = parent(
  'salma',
  'Salma',
  { email: 'salma@famille.test', phone: '20 123 456' },
  { isPrimaryContact: true },
);
const FATHER = parent(
  'karim',
  'Karim',
  { email: 'parent-7f3a@import.invalid', phone: null },
  { relationType: 'FATHER' },
);

function openFile(parents: () => unknown, routes: Parameters<typeof fakeSchoolApi>[0] = {}) {
  const calls = fakeSchoolApi({
    'GET /api/students/s1': () => ALI,
    'GET /api/parent-relations': parents,
    ...routes,
  });
  return open(<StudentDetailScreen />).then(() => calls);
}

const linked =
  (...items: unknown[]) =>
  () => ({ items, total: items.length });

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  visit('/students/s1', { id: 's1' });
});
afterEach(close);

it('says who they are to the child, and whom to call first', async () => {
  await openFile(linked(MOTHER, FATHER));

  const shown = texts();
  const mother = shown.indexOf('Salma Zouari');
  expect(shown.slice(mother, mother + 4)).toEqual([
    'Salma Zouari',
    'Mère',
    'Contact principal',
    'salma@famille.test',
  ]);
  const father = shown.indexOf('Karim Zouari');
  expect(shown.slice(father, father + 3)).toEqual(['Karim Zouari', 'Père', "Pas d'adresse e-mail"]);
});

it('calls the one whose number the school has', async () => {
  const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  await openFile(linked(MOTHER, FATHER));

  await touch('Appeler le 20 123 456');

  expect(opened.mock.calls).toEqual([['tel:20123456']]);
  expect(buttonNames().filter((name) => name.startsWith('Appeler'))).toHaveLength(1);
});

it('writes to them, with the conversations behind', async () => {
  const calls = await openFile(linked(MOTHER), {
    'POST /api/messaging/conversations': () => ({ id: 'c1' }),
  });

  await press('Écrire à Salma Zouari');

  expect(calls.at(-1)).toEqual({
    route: 'POST /api/messaging/conversations',
    body: { recipientUserId: 'salma' },
  });
  expect(router.push).toHaveBeenLastCalledWith(
    { pathname: '/(app)/messages/[id]', params: { id: 'c1', name: 'Salma Zouari' } },
    { withAnchor: true },
  );
});

it('shows that the conversation is being opened', async () => {
  let isSpinning = false;
  await openFile(linked(MOTHER), {
    'POST /api/messaging/conversations': async () => {
      isSpinning = await appears(isWaiting);
      return { id: 'c1' };
    },
  });

  await press('Écrire à Salma Zouari');

  expect(isSpinning).toBe(true);
  expect(isWaiting()).toBe(false);
});

it('leaves alone somebody who went to another tab before the answer', async () => {
  await openFile(linked(MOTHER), {
    'POST /api/messaging/conversations': () => {
      jest.mocked(navigation.isFocused).mockReturnValueOnce(false);
      return { id: 'c1' };
    },
  });

  await press('Écrire à Salma Zouari');

  expect(router.push).not.toHaveBeenCalled();
});

it('says why the school does not let a message go', async () => {
  await openFile(linked(MOTHER), {
    'POST /api/messaging/conversations': () => refuse(404, { code: 'RECIPIENT_NOT_FOUND' }),
  });

  await press('Écrire à Salma Zouari');

  expect(texts()).toContain('Vous ne pouvez pas écrire à cette personne.');
});

it('does not offer parents to write to themselves, nor to one another', async () => {
  signIn('PARENT');
  await openFile(linked(MOTHER));

  expect(texts()).toContain('Salma Zouari');
  expect(buttonNames().join()).not.toContain('Écrire à');
});

it('does not write to somebody whose account is closed', async () => {
  await openFile(
    linked(parent('salma', 'Salma', { isActive: false, email: 'salma@famille.test' })),
  );

  expect(texts()).toContain('Compte désactivé');
  expect(buttonNames().join()).not.toContain('Écrire à');
});

it('leaves out what a teacher is not given', async () => {
  signIn('TEACHER');
  await openFile(linked(parent('salma', 'Salma')));

  expect(texts()).toContain('Salma Zouari');
  expect(texts()).not.toContain("Pas d'adresse e-mail");
});

it('says that there is none, which is not the same as not knowing', async () => {
  let answer: unknown = refuse(403);
  await openFile(() => answer);
  expect(texts()).toContain('Impossible de charger les parents.');
  expect(texts()).not.toContain('Aucun parent lié pour le moment.');

  answer = { items: [], total: 0 };
  await press('Réessayer');

  expect(texts()).toContain('Aucun parent lié pour le moment.');
});
