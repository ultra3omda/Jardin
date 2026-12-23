import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const init = vi.hoisted(() => vi.fn());
vi.mock('@sentry/nestjs', () => ({ init }));

/** instrument.ts acts when it is imported: load it again for each environment. */
async function bootWith(env: Record<string, string>): Promise<Record<string, unknown>> {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  await import('./instrument');
  return init.mock.calls[0]?.[0] as Record<string, unknown>;
}

describe('Sentry bootstrap', () => {
  beforeEach(() => {
    vi.resetModules();
    init.mockClear();
    for (const name of ['SENTRY_DSN_API', 'SENTRY_ENVIRONMENT', 'KLASSO_RELEASE']) {
      vi.stubEnv(name, '');
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('tells preprod events from production ones and names the release', async () => {
    const options = await bootWith({
      SENTRY_DSN_API: 'https://key@o1.ingest.sentry.io/2',
      NODE_ENV: 'production',
      SENTRY_ENVIRONMENT: 'preprod',
      KLASSO_RELEASE: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    });

    expect(options).toMatchObject({
      environment: 'preprod',
      release: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      sendDefaultPii: false,
    });
  });

  it('falls back to NODE_ENV and no release outside the server', async () => {
    const options = await bootWith({
      SENTRY_DSN_API: 'https://key@o1.ingest.sentry.io/2',
      NODE_ENV: 'development',
    });

    expect(options.environment).toBe('development');
    expect(options.release).toBeUndefined();
  });

  it('stays off without a DSN', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);

    expect(await bootWith({ NODE_ENV: 'production' })).toBeUndefined();
  });
});
