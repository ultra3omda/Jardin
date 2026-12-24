/**
 * Who shares a counter of requests. A whole school, or all the customers of a
 * mobile operator, reach Klasso from one address: they must not use up each
 * other's requests. The limits are off under test, so this turns them on.
 */
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { UserRole, type User } from '@prisma/client';
import type { Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { DocumentLinksService } from '../src/auth/document-links/document-links.service';
import { AccountsHarness } from './support/accounts-harness';

/** Requests a minute one route takes from one person. */
const LIMIT = 100;
const PLACE = '198.51.100.40';
const OTHER_PLACE = '203.0.113.41';
/**
 * Passwords tried a minute from one address. The first evening of a school
 * year, a whole class signs in from the school.
 */
const CLASS_SIZE = 30;

describe('Limit on requests (e2e)', () => {
  let harness: AccountsHarness;
  let jwt: JwtService;
  let teacher: User;
  let director: User;

  beforeAll(async () => {
    harness = await AccountsHarness.start('rate-limit');
    (harness.app as NestExpressApplication).set('trust proxy', true);
    jwt = new JwtService({ secret: process.env.JWT_ACCESS_SECRET });
  });

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    const school = await harness.createSchool();
    teacher = await harness.createAccount(school.id, UserRole.TEACHER);
    director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
    vi.stubEnv('NODE_ENV', 'production');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function tokenOf({ id, email, tenantId, role }: User, options: object = {}): string {
    return jwt.sign({ sub: id, email, tenantId, role }, { expiresIn: '15m', ...options });
  }

  async function read(token: string, from = PLACE): Promise<Response> {
    return harness.http
      .get('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .set('X-Forwarded-For', from);
  }

  async function tryPassword({ from, token }: { from: string; token?: string }): Promise<number> {
    const { status } = await harness.http
      .post('/api/auth/login')
      .set('X-Forwarded-For', from)
      .set(token ? { Authorization: `Bearer ${token}` } : {})
      .send({ email: harness.email('parent'), password: 'Not-The-Password-1' });
    return status;
  }

  async function useUp(token: string, from = PLACE): Promise<number[]> {
    const answers = await Promise.all(Array.from({ length: LIMIT }, () => read(token, from)));
    return [...new Set(answers.map(({ status }) => status))];
  }

  it('applies to each person, not to everybody at the same address', async () => {
    expect(await useUp(tokenOf(teacher))).toEqual([200]);

    expect((await read(tokenOf(teacher))).status).toBe(429);
    expect((await read(tokenOf(director))).status).toBe(200);
  });

  it('is not started again by renewing the session', async () => {
    await useUp(tokenOf(teacher));

    expect((await read(tokenOf(teacher, { expiresIn: '14m' }))).status).toBe(429);
  });

  it('applies place by place, since visitors of the demo share their accounts', async () => {
    await useUp(tokenOf(teacher));

    expect((await read(tokenOf(teacher), OTHER_PLACE)).status).toBe(200);
  });

  it.each([
    { kind: 'forged', options: { secret: 'x'.repeat(48) }, from: '203.0.113.50' },
    { kind: 'expired', options: { expiresIn: '-1m' }, from: '203.0.113.51' },
  ])(
    'counts a $kind token by place, not against the person it names',
    async ({ options, from }) => {
      expect(await useUp(tokenOf(teacher, options), from)).toEqual([401]);

      expect((await read(tokenOf(director, options), from)).status).toBe(429);
      expect((await read(tokenOf(teacher), from)).status).toBe(200);
    },
  );

  it('applies to each person who opens a document by a link', async () => {
    // Report cards come out for a whole school at once.
    const from = '203.0.113.53';
    const path = '/api/bulletins/nobody/no-term/pdf';
    const links = harness.moduleRef.get(DocumentLinksService);
    const [url, hers] = await Promise.all([links.mint(path, teacher), links.mint(path, director)]);
    const open = async (address: string): Promise<number> =>
      (await harness.http.get(address).set('X-Forwarded-For', from)).status;

    const opened = await Promise.all(Array.from({ length: LIMIT }, () => open(url)));

    expect([...new Set(opened)]).toEqual([404]);
    expect(await open(url)).toBe(429);
    expect(await open(hers)).toBe(404);
  });

  it('lets a whole class sign in from the same address', async () => {
    const statuses = await Promise.all(
      Array.from({ length: CLASS_SIZE }, () => tryPassword({ from: PLACE })),
    );

    expect([...new Set(statuses)]).toEqual([401]);
  });

  it('counts by place alone where nobody needs to be signed in', async () => {
    const from = '203.0.113.52';
    await Promise.all(
      Array.from({ length: CLASS_SIZE }, () => tryPassword({ from, token: tokenOf(teacher) })),
    );

    expect(await tryPassword({ from, token: tokenOf(director) })).toBe(429);
  });
});
