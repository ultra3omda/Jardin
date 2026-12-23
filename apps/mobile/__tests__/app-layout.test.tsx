/** The frame of the app, around every tab. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Text } from 'react-native';

import AppLayout from '@/app/(app)/_layout';
import { useJournal } from '@/lib/api/school-life';
import i18n from '@/lib/i18n';
import { endSession, openSession } from '@/lib/auth/session';
import { openInTab, switchTab, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

const JOURNAL = 'GET /api/journal';
const TEN_MINUTES = 10 * 60_000;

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
  const api = installFakeApi({ [JOURNAL]: () => json(200, { items: [], total: 0 }) });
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
  installFakeApi({ [JOURNAL]: () => json(200, { items: [], total: 0 }) });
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
  expect(consoleError).toHaveBeenCalledWith(
    expect.stringMatching(/^\[klasso\] screen \(TypeError/),
  );

  isBroken = false;
  await screen.press('Réessayer');
  expect(screen.shows('Les nouvelles de Lina')).toBe(true);
  consoleError.mockRestore();
});
