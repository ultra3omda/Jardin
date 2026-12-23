/** Renewal ahead of time, so that people never meet an expired session. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { act } from 'react';
import { moveAppTo } from '@/lib/test-utils/app-state';
import {
  fakeAccessToken,
  installFakeApi,
  json,
  networkDown,
  type FakeApi,
} from '@/lib/test-utils/fake-api';
import { render, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';
import { endSession, openSession } from '../session';
import { useSessionKeeper } from '../use-session-keeper';

const MINUTE = 60_000;

function KeptSession() {
  useSessionKeeper();
  return null;
}

let screen: Screen;
const renewals = (api: FakeApi) => api.callsTo('POST /api/auth/refresh').length;
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

async function start(lifetimeSec?: number): Promise<void> {
  await openSession({
    ...sessionOf(TEACHER, 'first'),
    accessToken: fakeAccessToken(TEACHER.id, 'first', lifetimeSec),
  });
  screen = await render(<KeptSession />);
}

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
  await moveAppTo('active');
});

afterEach(async () => {
  screen.unmount();
  await endSession(null);
  jest.useRealTimers();
});

it('renews about a minute before the token expires, then again for the next token', async () => {
  const api = installFakeApi({
    'POST /api/auth/refresh': (_, nth) => json(200, sessionOf(TEACHER, `renewal-${nth}`)),
  });
  await start();

  await wait(13 * MINUTE);
  expect(renewals(api)).toBe(0);

  await wait(MINUTE);
  await screen.settle();
  expect(renewals(api)).toBe(1);

  await wait(15 * MINUTE);
  expect(renewals(api)).toBe(2);
});

it('leaves a background app alone, and renews when it comes back', async () => {
  const api = installFakeApi({
    'POST /api/auth/refresh': () => json(200, sessionOf(TEACHER, 'renewed')),
  });
  await start();

  await moveAppTo('background');
  await wait(60 * MINUTE);
  expect(renewals(api)).toBe(0);

  await moveAppTo('active');
  await wait(0);
  expect(renewals(api)).toBe(1);
});

it('does not insist while the API is out of reach', async () => {
  const api = installFakeApi({ 'POST /api/auth/refresh': networkDown });
  await start();

  await wait(20 * MINUTE);

  expect(renewals(api)).toBe(1);
});

it('does not renew in a loop when the API issues very short tokens', async () => {
  const api = installFakeApi({
    'POST /api/auth/refresh': (_, nth) =>
      json(200, {
        ...sessionOf(TEACHER, `short-${nth}`),
        accessToken: fakeAccessToken(TEACHER.id, `short-${nth}`, 60),
      }),
  });
  await start(60);

  await wait(2 * MINUTE);

  expect(renewals(api)).toBeLessThanOrEqual(4);
});
