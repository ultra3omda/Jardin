/** The tools of someone on the phone: what the hub lists, and what a link to a tool opens. */
jest.mock('expo-router', () => ({
  ...jest.requireActual('@/lib/test-utils/expo-router-mock'),
  Stack: jest.requireActual('./support/fake-stack').Stack,
}));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ManageLayout from '@/app/(app)/manage/_layout';
import ManageHubScreen from '@/app/(app)/manage/index';
import { router } from 'expo-router';

import { fakeSchoolApi, signIn } from './support/fake-school-api';
import { follow } from './support/fake-stack';
import { close, open, press, RENDER_TIMEOUT_MS, texts } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

beforeEach(() => {
  fakeSchoolApi({});
});
afterEach(close);

describe('the hub', () => {
  it('lists the tools of the person, in the words of their school', async () => {
    signIn('STAFF', { type: 'KINDERGARTEN' });

    await open(<ManageHubScreen />);

    expect(texts()).toEqual(expect.arrayContaining(['Enfants', 'Cantine', 'Santé', 'Sécurité']));
    expect(texts()).not.toEqual(expect.arrayContaining(['Finances']));
    expect(texts()).not.toEqual(expect.arrayContaining(['Annuaire']));
  });

  it('names the roll call as the staff uses it: they read it, and take none', async () => {
    signIn('STAFF');

    await open(<ManageHubScreen />);

    expect(texts()).toContain('Absences et présences');
    expect(texts()).not.toContain("Faire l'appel");
  });

  it('opens the tool that is pressed', async () => {
    signIn('TEACHER');
    await open(<ManageHubScreen />);

    await press('Observations');

    expect(router.push).toHaveBeenCalledWith('/(app)/manage/observations', expect.anything());
  });
});

describe('a screen of the folder', () => {
  async function openLinkTo(name: string) {
    follow(name);
    await open(<ManageLayout />);
  }

  it('opens to those it is made for, with its title', async () => {
    signIn('STAFF');

    await openLinkTo('security');

    expect(texts()).toEqual(['Sécurité', 'Son contenu']);
  });

  it('tells the others that it is not for them', async () => {
    signIn('TEACHER');

    await openLinkTo('finance');

    expect(texts()).toContain('Accès réservé');
    expect(texts()).not.toContain('Son contenu');
  });

  it('tells the direction of a nursery that it has no use for it', async () => {
    signIn('SCHOOL_ADMIN', { type: 'KINDERGARTEN' });

    await openLinkTo('subjects');

    expect(texts()).toContain("Un jardin d'enfants n'utilise pas cet écran.");
    expect(texts()).not.toContain('Son contenu');
  });

  it('keeps the hub closed to a parent, who has no tool', async () => {
    signIn('PARENT');

    await openLinkTo('index');

    expect(texts()).toContain('Accès réservé');
  });

  it.each([
    ['SCHOOL_ADMIN', 'Gestion'],
    ['TEACHER', 'Mes outils'],
    ['STAFF', 'Mes outils'],
  ] as const)('calls the hub of %s « %s »', async (role, title) => {
    signIn(role);

    await openLinkTo('index');

    expect(texts()).toEqual([title, 'Son contenu']);
  });
});
