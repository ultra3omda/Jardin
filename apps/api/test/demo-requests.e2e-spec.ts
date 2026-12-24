/**
 * Demo requests e2e — the public form's endpoint over HTTP, against the real
 * database, up to what the super-admin reads in the back office.
 *
 * Resend is mocked. The first app runs without a Turnstile secret, as production
 * does today; the second one has a secret and a mocked Cloudflare answer.
 */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createId } from '@paralleldrive/cuid2';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppModule } from '../src/app.module';
import { ResendService } from '../src/common/email/resend.service';
import { PrismaService } from '../src/common/prisma/prisma.service';

const ENDPOINT = '/api/public/demo-request';
const EMAIL_DOMAIN = 'demo-request-e2e.test';
const SUPER_ADMIN = `super@${EMAIL_DOMAIN}`;
// Generated at runtime: only opens the throwaway account of this suite.
const PASSWORD = createId();

const BODY = {
  firstName: 'Karim',
  lastName: 'Test',
  schoolName: 'École E2E',
  studentsCount: '50-200',
  locale: 'fr',
  elapsedMs: 30_000,
};

/** Long enough for the requests sent together to overlap. */
const TIME_TO_SEND_MS = 200;

const send = vi.fn();

async function bootApp(): Promise<INestApplication> {
  const mod = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ResendService)
    .useValue({ send })
    .compile();
  const app = mod.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.setGlobalPrefix('api', { exclude: ['health'] });
  // Listening for good, as in AccountsHarness: requests are sent here at the same moment.
  await app.listen(0, '127.0.0.1');
  return app;
}

async function removeRequestsOfThisSuite(app: INestApplication): Promise<void> {
  await app.get(PrismaService).auditLog.deleteMany({
    where: {
      action: { in: ['demo.requested', 'demo.confirmed'] },
      metadata: { path: ['email'], string_ends_with: EMAIL_DOMAIN },
    },
  });
}

describe('POST /public/demo-request (e2e)', () => {
  let app: INestApplication;
  let superToken: string;

  beforeAll(async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', undefined);
    app = await bootApp();
    const prisma = app.get(PrismaService);
    await prisma.user.deleteMany({ where: { email: SUPER_ADMIN } });
    await prisma.user.create({
      data: {
        id: createId(),
        tenantId: null,
        email: SUPER_ADMIN,
        firstName: 'Super',
        lastName: 'E2E',
        role: UserRole.SUPER_ADMIN,
        passwordHash: await bcrypt.hash(PASSWORD, 4),
        emailVerifiedAt: new Date(),
      },
    });
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: SUPER_ADMIN, password: PASSWORD })
      .expect(200);
    superToken = login.body.accessToken as string;
  });

  beforeEach(() => {
    send.mockReset().mockResolvedValue({ success: true, id: 'mail-1' });
  });

  afterAll(async () => {
    await removeRequestsOfThisSuite(app);
    await app.get(PrismaService).user.deleteMany({ where: { email: SUPER_ADMIN } });
    await app.close();
    vi.unstubAllEnvs();
  });

  async function listAsSuperAdmin(): Promise<Array<Record<string, unknown>>> {
    const res = await request(app.getHttpServer())
      .get('/api/admin/demo-requests')
      .set('Authorization', `Bearer ${superToken}`)
      .expect(200);
    return res.body as Array<Record<string, unknown>>;
  }

  it('gives the super-admin everything an Arabic-speaking prospect typed, even with no e-mail sent', async () => {
    send.mockResolvedValue({ success: false, error: 'domain not verified' });

    const res = await request(app.getHttpServer())
      .post(ENDPOINT)
      .send({
        ...BODY,
        email: `ar@${EMAIL_DOMAIN}`,
        locale: 'ar',
        phone: '+216 71 123 456',
        message: 'يرجى الاتصال بعد الرابعة',
      })
      .expect(200);

    expect(res.body).toMatchObject({ success: true, confirmationSent: false });
    const saved = (await listAsSuperAdmin()).find((r) => r.requestId === res.body.requestId);
    expect(saved).toMatchObject({
      firstName: 'Karim',
      lastName: 'Test',
      email: `ar@${EMAIL_DOMAIN}`,
      phone: '+216 71 123 456',
      schoolName: 'École E2E',
      studentsCount: '50-200',
      message: 'يرجى الاتصال بعد الرابعة',
      locale: 'ar',
      status: 'NEW',
    });
  });

  it.each(['en', 'es'])(
    'accepts the %s form with the phone and message left empty',
    async (locale) => {
      const email = `${locale}@${EMAIL_DOMAIN}`;

      const res = await request(app.getHttpServer())
        .post(ENDPOINT)
        .send({ ...BODY, email, locale, phone: '', message: '', website: '' })
        .expect(200);

      expect(res.body).toMatchObject({ success: true, confirmationSent: true });
      expect(send.mock.calls.map(([mail]) => mail.to)).toContain(email);
    },
  );

  it('confirms once a day to the same address, and does not tell that it already did', async () => {
    const body = { ...BODY, email: `twice@${EMAIL_DOMAIN}` };
    const ask = async () => request(app.getHttpServer()).post(ENDPOINT).send(body).expect(200);

    const first = await ask();
    const second = await ask();

    expect(second.body).toEqual({ ...first.body, requestId: second.body.requestId });
    expect(send.mock.calls.filter(([mail]) => mail.to === body.email)).toHaveLength(1);
  });

  it('confirms once to an address typed in several requests sent together', async () => {
    const body = { ...BODY, email: `together@${EMAIL_DOMAIN}` };
    send.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, TIME_TO_SEND_MS));
      return { success: true, id: 'mail-1' };
    });

    const answers = await Promise.all(
      [1, 2, 3].map(() => request(app.getHttpServer()).post(ENDPOINT).send(body)),
    );

    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
    expect(send.mock.calls.filter(([mail]) => mail.to === body.email)).toHaveLength(1);
  });

  it('confirms the second time when the first mail could not leave', async () => {
    const body = { ...BODY, email: `later@${EMAIL_DOMAIN}` };
    send.mockResolvedValue({ success: false, error: 'provider down' });
    await request(app.getHttpServer()).post(ENDPOINT).send(body).expect(200);
    send.mockResolvedValue({ success: true, id: 'mail-2' });

    const res = await request(app.getHttpServer()).post(ENDPOINT).send(body).expect(200);

    expect(res.body).toMatchObject({ success: true, confirmationSent: true });
  });

  it.each([
    ['filled the hidden field', { website: 'http://spam.example' }],
    ['answered before anyone could read the page', { elapsedMs: 200 }],
  ])('refuses a robot that %s', async (_case, trap) => {
    const res = await request(app.getHttpServer())
      .post(ENDPOINT)
      .send({ ...BODY, email: `robot@${EMAIL_DOMAIN}`, ...trap })
      .expect(400);

    expect(JSON.stringify(res.body)).toContain('SPAM_SUSPECTED');
    expect(send).not.toHaveBeenCalled();
  });

  it('rejects a body with missing fields', async () => {
    await request(app.getHttpServer()).post(ENDPOINT).send({ firstName: 'X' }).expect(400);
  });
});

describe('POST /public/demo-request with Turnstile configured (e2e)', () => {
  let app: INestApplication;
  const siteverify = vi.fn();

  beforeAll(async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'test-turnstile-secret-ci');
    app = await bootApp();
  });

  beforeEach(() => {
    send.mockReset().mockResolvedValue({ success: true, id: 'mail-1' });
    siteverify.mockReset();
    vi.stubGlobal('fetch', siteverify);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(async () => {
    await removeRequestsOfThisSuite(app);
    await app.close();
    vi.unstubAllEnvs();
  });

  it('accepts a token Cloudflare recognises', async () => {
    siteverify.mockResolvedValue(Response.json({ success: true }));

    await request(app.getHttpServer())
      .post(ENDPOINT)
      .send({ ...BODY, email: `token@${EMAIL_DOMAIN}`, turnstileToken: 'cf-valid-test-token' })
      .expect(200);
  });

  it.each([
    ['is missing', undefined],
    ['is refused by Cloudflare', 'bad-token-12345'],
  ])('answers 400 when the token %s', async (_case, turnstileToken) => {
    siteverify.mockResolvedValue(Response.json({ success: false, 'error-codes': ['bad-token'] }));

    const res = await request(app.getHttpServer())
      .post(ENDPOINT)
      .send({ ...BODY, email: `token@${EMAIL_DOMAIN}`, turnstileToken })
      .expect(400);

    expect(JSON.stringify(res.body)).toContain('TURNSTILE_FAILED');
    expect(send).not.toHaveBeenCalled();
  });
});
