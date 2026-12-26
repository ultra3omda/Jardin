import { router } from 'expo-router';
import { cloneElement, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CommercialOrgsScreen from '@/app/(app)/commercial/index';
import { anOrganization } from './support/an-organization';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import {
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

// Navigation needs a running app. As on a phone, a link gives its press to the element it
// holds: nothing happens when that element does not answer to touches.
jest.mock('expo-router', () => {
  const push = jest.fn();
  return {
    Link: ({ href, children }: { href: unknown; children: MockPressable }) =>
      mockWithPress(children, () => push(href)),
    router: { push },
  };
});

type MockPressable = ReactElement<{ onPress?: () => void }>;
const mockWithPress = (child: MockPressable, onPress: () => void) =>
  cloneElement(child, { onPress });

const PHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};

const ORGANIZATIONS = 'GET /api/commercial/organizations';
const NEW = 'Nouvelle organisation';

const JASMINS = anOrganization();
const OLIVIERS = anOrganization({
  id: 'oliviers',
  name: 'Les Oliviers',
  slug: 'les-oliviers',
  status: 'PENDING_ONBOARDING',
  onboardingCompleted: false,
  inviteStatus: 'pending',
  contractsCount: 2,
});

const openList = () =>
  open(
    <SafeAreaProvider initialMetrics={PHONE}>
      <CommercialOrgsScreen />
    </SafeAreaProvider>,
  );

beforeEach(() => signIn('COMMERCIAL'));
afterEach(close);

describe('The schools of a sales agent', () => {
  it('open when they are touched, and are announced with all that their card says', async () => {
    fakeSchoolApi({ [ORGANIZATIONS]: () => [JASMINS, OLIVIERS] });
    await openList();

    await touch(
      "Les Jasmins, Ouverte, Direction active, 1 contrat, Code de l'établissement : les-jasmins",
    );

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/commercial/[id]',
      params: { id: 'jasmins' },
    });
  });

  it('say in words where they stand', async () => {
    fakeSchoolApi({ [ORGANIZATIONS]: () => [OLIVIERS] });
    await openList();

    expect(texts()).toEqual(
      expect.arrayContaining([
        'Les Oliviers',
        '2 contrats',
        'Pas encore ouverte',
        "Code de l'établissement : les-oliviers",
        'Invitation en attente',
      ]),
    );
    expect(texts().join('\n')).not.toMatch(/onboarding|admin| · /i);
  });

  it.each([
    ['was answered', { inviteStatus: 'consumed', onboardingCompleted: false }, 'Direction active'],
    ['was never sent, the school being set up', { inviteStatus: null }, 'Direction active'],
    ['has expired', { inviteStatus: 'expired', onboardingCompleted: false }, 'Invitation expirée'],
    ['was never sent', { inviteStatus: null, onboardingCompleted: false }, 'Pas de directeur'],
  ] as const)('tell who runs them when the invitation %s', async (_when, state, words) => {
    fakeSchoolApi({ [ORGANIZATIONS]: () => [anOrganization(state)] });
    await openList();

    expect(texts()).toContain(words);
  });

  it('can be asked for again when they did not come', async () => {
    let isDown = true;
    fakeSchoolApi({ [ORGANIZATIONS]: () => (isDown ? refuse(503) : [JASMINS]) });
    await openList();
    expect(texts()).toContain('Impossible de charger les organisations.');

    isDown = false;
    await press('Réessayer');

    expect(texts()).toContain('Les Jasmins');
  });

  it('say where they will come from when there is none yet', async () => {
    fakeSchoolApi({ [ORGANIZATIONS]: () => [] });
    await openList();

    expect(texts()).toContain('Les écoles que vous inscrivez apparaîtront ici.');
  });

  it('offer to register the first one when there is none, with one button', async () => {
    fakeSchoolApi({ [ORGANIZATIONS]: () => [] });
    await openList();
    expect(buttonNames().filter((name) => name === NEW)).toHaveLength(1);

    await press(NEW);

    expect(router.push).toHaveBeenCalledWith('/(app)/commercial/new');
  });

  it.each([
    ['there are some', () => [JASMINS, OLIVIERS]],
    ['they did not come', () => refuse(503)],
  ])('keep one button to register another when %s', async (_when, answer) => {
    fakeSchoolApi({ [ORGANIZATIONS]: answer });
    await openList();

    expect(buttonNames().filter((name) => name === NEW)).toHaveLength(1);
  });

  it('never turn a wheel in the page while they are read', async () => {
    let isTurning: boolean | null = null;
    fakeSchoolApi({
      [ORGANIZATIONS]: () => {
        isTurning = isWaiting();
        return [JASMINS];
      },
    });
    await openList();

    expect(isTurning).toBe(false);
  });
});
