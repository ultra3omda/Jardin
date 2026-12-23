/**
 * What really leaves for Sentry, with the real library: a server receives a
 * request full of private things, and fails.
 */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { Prisma } from '@prisma/client';
import * as Sentry from '@sentry/nestjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const { sent } = vi.hoisted(() => ({ sent: [] as unknown[] }));

vi.mock('@sentry/nestjs', async (importOriginal) => {
  const library = await importOriginal<typeof import('@sentry/nestjs')>();
  const transport = () => ({
    send: (envelope: unknown) => {
      sent.push(envelope);
      return Promise.resolve({});
    },
    flush: () => Promise.resolve(true),
  });
  return {
    ...library,
    init: (options: Parameters<typeof library.init>[0]) =>
      library.init({ ...options, tracesSampleRate: 1, transport }),
  };
});

const PRIVATE = 'klasso-private';
const SEARCH = `search=${PRIVATE}`;

describe('What the API tells Sentry', () => {
  let server: Server;
  let reports: string;

  beforeAll(async () => {
    vi.stubEnv('SENTRY_DSN_API', 'https://key@o1.ingest.sentry.io/2');
    await import('./instrument');

    server = createServer((request, response) => {
      request.resume().on('end', () => {
        const quote = `Invalid \`create()\` invocation: { firstName: "${PRIVATE}" }`;
        Sentry.captureException(
          new Prisma.PrismaClientValidationError(quote, { clientVersion: '5' }),
        );
        response.end();
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;

    await fetch(`http://127.0.0.1:${port}/api/students?${SEARCH}`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${PRIVATE}`,
        cookie: `klasso_session=${PRIVATE}`,
        'content-type': 'application/json',
        'x-forwarded-for': PRIVATE,
      },
      body: JSON.stringify({ password: PRIVATE }),
    });
    await Sentry.flush();
    reports = JSON.stringify(sent);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await new Promise((resolve) => server.close(resolve));
    await Sentry.close();
  });

  it('names what failed, and where', () => {
    expect(reports).toContain('PrismaClientValidationError');
    expect(reports).toContain('/api/students');
    expect(reports).toContain('"type":"transaction"');
  });

  it('says nothing of the person nor of what they were writing', () => {
    expect(reports).not.toContain(PRIVATE);
  });
});
