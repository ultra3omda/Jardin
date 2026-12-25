import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const init = vi.hoisted(() => vi.fn());
vi.mock('@sentry/nextjs', () => ({ init }));

const SECRET_LINK = 'https://klasso.tn/fr/reset-password?token=secret';
const DSN = 'https://key@o1.ingest.sentry.io/2';

/** Each file acts when it is imported. */
const PLACES = {
  browser: () => import('../../sentry.client.config'),
  server: () => import('../../sentry.server.config'),
  edge: () => import('../../sentry.edge.config'),
};

describe.each(Object.entries(PLACES))('Sentry in the %s', (_place, start) => {
  beforeEach(() => {
    vi.resetModules();
    init.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('hears about errors and slow pages, never about people', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN_WEB', DSN);
    await start();

    const options = init.mock.calls[0]![0];
    const report = { request: { url: SECRET_LINK, cookies: { klasso_session: 'secret' } } };

    const kept = { request: { url: 'https://klasso.tn/fr/reset-password' } };
    expect(options.beforeSend(report)).toEqual(kept);
    expect(options.beforeSendTransaction(report)).toEqual(kept);
    expect(options.sendDefaultPii).toBe(false);
  });

  it('times how fast a page answers without naming the pupil whose field was touched', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN_WEB', DSN);
    await start();

    const options = init.mock.calls[0]![0];
    const description =
      'td > input.mark[aria-label="Note de Yasmine "Mimi" Trabelsi"][type="text"]';

    expect(options.beforeSendSpan({ op: 'ui.interaction.click', description })).toEqual({
      op: 'ui.interaction.click',
      description: 'td > input.mark[type="text"]',
    });
  });

  it.each([
    ['the commit its image was built from', 'a1b2c3d', 'a1b2c3d'],
    ['nothing when the image was not told', '', undefined],
  ])('gives as its version %s', async (_what, built, release) => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN_WEB', DSN);
    vi.stubEnv('NEXT_PUBLIC_RELEASE', built);
    await start();

    expect(init.mock.calls[0]![0].release).toBe(release);
  });

  it('stays off without an address to write to', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN_WEB', '');
    await start();

    expect(init).not.toHaveBeenCalled();
  });
});
