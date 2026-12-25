/** The frame of the app, around every tab. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import { Text } from 'react-native';

import AppLayout from '@/app/(app)/_layout';
import { useJournal } from '@/lib/api/school-life';
import i18n from '@/lib/i18n';
import { endSession, openSession } from '@/lib/auth/session';
import { openInTab, switchTab, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, networkDown } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

const JOURNAL = 'GET /api/journal';
const UNREAD = 'GET /api/notifications/unread-count';
const TEN_MINUTES = 10 * 60_000;
const OUT_OF_DATE = 'La mise à jour a échoué.';

const emptyJournal = () => json(200, { items: [], total: 0 });
const nothingUnread = () => json(200, { count: 0 });

function JournalTab() {
  useJournal();
  return null;
}

beforeAll(() => i18n.changeLanguage('fr'));

beforeEach(async () => {
  useFakeClock();
  await openSession(sessionOf(PARENT, 'current'));
  visit('/dashboard');
});

afterEach(async () => {
  openInTab(null);
  await endSession(null);
  jest.useRealTimers();
});

it('reloads what is out of date when another tab is displayed', async () => {
  const api = installFakeApi({ [JOURNAL]: emptyJournal, [UNREAD]: nothingUnread });
  const screen = await render(
    <WithQueries>
      <>
        <AppLayout />
        <JournalTab />
      </>
    </WithQueries>,
  );
  await screen.run(switchTab);
  expect(api.callsTo(JOURNAL)).toHaveLength(1);

  await screen.wait(TEN_MINUTES);
  await screen.run(switchTab);

  expect(api.callsTo(JOURNAL)).toHaveLength(2);
});

it('keeps the menu when a page breaks, and opens the page again on demand', async () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  installFakeApi({ [UNREAD]: nothingUnread });
  let isBroken = true;
  function Page() {
    if (isBroken) throw new TypeError('Cannot read the first name of nobody');
    return <Text>Les nouvelles de Lina</Text>;
  }
  openInTab(<Page />);

  const screen = await render(
    <WithQueries>
      <AppLayout />
    </WithQueries>,
  );
  expect(screen.shows("Cette page n'a pas pu s'afficher.")).toBe(true);
  // Says which page it was.
  expect(consoleError).toHaveBeenCalledWith(
    expect.stringMatching(/^\[klasso\] dashboard \(TypeError/),
  );

  isBroken = false;
  await screen.press('Réessayer');
  expect(screen.shows('Les nouvelles de Lina')).toBe(true);
  consoleError.mockRestore();
});

describe('without a network', () => {
  async function openThenLoseTheNetwork(lost: string) {
    let isLost = false;
    const until = (answer: () => Response) => () => (isLost ? networkDown() : answer());
    installFakeApi({
      [JOURNAL]: lost === JOURNAL ? until(emptyJournal) : emptyJournal,
      [UNREAD]: lost === UNREAD ? until(nothingUnread) : nothingUnread,
    });
    openInTab(<JournalTab />);
    const screen = await render(
      <WithQueries>
        <AppLayout />
      </WithQueries>,
    );
    expect(screen.shows(OUT_OF_DATE)).toBe(false);

    isLost = true;
    await screen.wait(TEN_MINUTES);
    await screen.run(switchTab);
    await screen.wait(TEN_MINUTES);
    return screen;
  }

  it('says above the tabs that the page is no longer up to date', async () => {
    const screen = await openThenLoseTheNetwork(JOURNAL);

    expect(screen.shows(OUT_OF_DATE)).toBe(true);
  });

  it('says nothing of the number on the bell, which no page shows', async () => {
    const screen = await openThenLoseTheNetwork(UNREAD);

    expect(screen.shows(OUT_OF_DATE)).toBe(false);
  });
});
