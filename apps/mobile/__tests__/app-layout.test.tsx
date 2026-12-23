/** The frame of the app, around every tab. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () =>
  jest.requireActual('@/lib/test-utils/expo-notifications-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import AppLayout from '@/app/(app)/_layout';
import { useJournal } from '@/lib/api/school-life';
import { endSession, openSession } from '@/lib/auth/session';
import { switchTab, visit } from '@/lib/test-utils/expo-router-mock';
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

beforeEach(async () => {
  useFakeClock();
  await openSession(sessionOf(PARENT, 'current'));
  visit('/dashboard');
});

afterEach(async () => {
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
