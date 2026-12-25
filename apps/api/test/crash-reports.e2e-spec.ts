/**
 * A screen of the phone that breaks tells the API, which tells whoever
 * maintains Klasso.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { UserRole } from '@prisma/client';
import * as Sentry from '@sentry/nestjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

vi.mock('@sentry/nestjs', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sentry/nestjs')>()),
  captureEvent: vi.fn(),
}));

const CRASH = {
  screen: 'students/[id]',
  name: 'TypeError',
  message: "Cannot read property 'firstName' of null",
  trace: '    at StudentCard (address at index.android.bundle:1:2345)',
  platform: 'android',
  version: '1.4.0',
};

describe('Crashes of the phone app (e2e)', () => {
  let harness: SchoolHarness;
  let parent: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('crashes');
    parent = await harness.account(await harness.openSchool(), UserRole.PARENT);
  });

  beforeEach(() => vi.mocked(Sentry.captureEvent).mockClear());

  afterAll(async () => {
    await harness.stop();
  });

  const send = (report: object) => harness.as(parent).post('/api/crash-reports').send(report);

  it('are told by anybody signed in, once each', async () => {
    await send(CRASH).expect(204);

    expect(vi.mocked(Sentry.captureEvent).mock.calls).toEqual([
      [
        expect.objectContaining({
          exception: { values: [{ type: CRASH.name, value: CRASH.message }] },
          tags: {
            app: 'mobile',
            'mobile.screen': CRASH.screen,
            'mobile.platform': CRASH.platform,
            'mobile.version': CRASH.version,
          },
          extra: { trace: CRASH.trace },
        }),
      ],
    ]);
  });

  it('may come from the libraries, which name their errors in two words', async () => {
    await send({ ...CRASH, screen: '+not-found', name: 'Invariant Violation' }).expect(204);
  });

  it('say nothing of who was reading the screen', async () => {
    await send(CRASH).expect(204);

    const told = JSON.stringify(vi.mocked(Sentry.captureEvent).mock.calls);
    expect(told).not.toContain(parent.user.id);
    expect(told).not.toContain(parent.user.email);
  });

  it.each([
    ['a screen that is no route', { screen: 'Amine Trabelsi <b>' }],
    ['a page of text for a message', { message: 'x'.repeat(301) }],
    ['an unknown phone', { platform: 'fridge' }],
    ['something else', { userId: 'u1' }],
  ])('are refused with %s', async (_what, wrong) => {
    await send({ ...CRASH, ...wrong }).expect(400);

    expect(Sentry.captureEvent).not.toHaveBeenCalled();
  });
});
