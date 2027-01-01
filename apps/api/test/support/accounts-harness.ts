/**
 * Shared harness for the account & session integration specs.
 *
 * Boots the real AppModule the way main.ts does — only the mail provider is
 * replaced, by an in-memory outbox — and creates schools and accounts directly
 * in the test database. Every row belongs to one `scope`, so a spec can remove
 * exactly what it created and nothing else.
 */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { createId } from '@paralleldrive/cuid2';
import { TenantType, type Prisma, type Tenant, type User, type UserRole } from '@prisma/client';
import { render } from '@react-email/render';
import * as bcrypt from 'bcrypt';
import request from 'supertest';

import { AppModule } from '../../src/app.module';
import { ResendService, type SendEmailOptions } from '../../src/common/email/resend.service';
import { readRequestBodies } from '../../src/common/http/request-bodies';
import { PrismaService } from '../../src/common/prisma/prisma.service';
import { deleteSchools } from './delete-schools';

/** Lowest bcrypt cost: these fixtures only need a valid hash, not a slow one. */
const FIXTURE_BCRYPT_ROUNDS = 4;
const POLL_INTERVAL_MS = 25;
const POLL_TIMEOUT_MS = 5_000;

export const FIXTURE_PASSWORD = 'Correct-Horse-42';

export interface TestSession {
  accessToken: string;
  refreshToken: string;
}

export interface AccountOverrides extends Partial<Prisma.UserUncheckedCreateInput> {
  password?: string;
}

export class AccountsHarness {
  private readonly tenantIds: string[] = [];
  private sequence = 0;

  private constructor(
    readonly app: INestApplication,
    readonly moduleRef: TestingModule,
    readonly prisma: PrismaService,
    /** Every mail the API tried to send, in order. */
    readonly outbox: SendEmailOptions[],
    /** Unique per run: used in every slug and e-mail address created here. */
    readonly scope: string,
  ) {}

  /**
   * @param keepsMailer keeps the real mail service, for the specs that watch
   * what goes out themselves, by standing in for `fetch`.
   */
  static async start(name: string, { keepsMailer = false } = {}): Promise<AccountsHarness> {
    const outbox: SendEmailOptions[] = [];
    const builder = Test.createTestingModule({ imports: [AppModule] });
    if (!keepsMailer) {
      builder.overrideProvider(ResendService).useValue({
        send: (options: SendEmailOptions) => {
          outbox.push(options);
          return Promise.resolve({ success: true });
        },
      });
    }
    const moduleRef = await builder.compile();

    const app = moduleRef.createNestApplication<NestExpressApplication>();
    readRequestBodies(app);
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.setGlobalPrefix('api', { exclude: ['health'] });
    // Listening for good: otherwise supertest opens and closes the server for each
    // request, which cuts off the others sent at the same moment.
    await app.listen(0, '127.0.0.1');

    const scope = `${name}-${Date.now().toString(36)}`;
    return new AccountsHarness(app, moduleRef, moduleRef.get(PrismaService), outbox, scope);
  }

  /** Removes everything this harness created, then closes the application. */
  async stop(): Promise<void> {
    const schools = await this.prisma.tenant.findMany({
      where: { OR: [{ id: { in: this.tenantIds } }, { slug: { startsWith: this.scope } }] },
      select: { id: true },
    });
    const tenantIds = schools.map(({ id }) => id);
    const owned: Prisma.UserWhereInput = {
      OR: [{ tenantId: { in: tenantIds } }, { email: { endsWith: this.emailDomain } }],
    };
    await this.prisma.auditLog.deleteMany({
      where: {
        OR: [
          { tenantId: { in: tenantIds } },
          { user: owned },
          { metadata: { path: ['email'], string_ends_with: this.emailDomain } },
        ],
      },
    });
    await deleteSchools(this.prisma, tenantIds);
    await this.prisma.user.deleteMany({ where: owned });
    await this.app.close();
  }

  get http(): ReturnType<typeof request> {
    return request(this.app.getHttpServer());
  }

  /** A fresh address nobody else uses. */
  email(localPart = 'user'): string {
    this.sequence += 1;
    return `${localPart}-${this.sequence}${this.emailDomain}`;
  }

  async createSchool(overrides: Partial<Prisma.TenantUncheckedCreateInput> = {}): Promise<Tenant> {
    this.sequence += 1;
    const tenant = await this.prisma.tenant.create({
      data: {
        id: createId(),
        name: `École ${this.sequence}`,
        slug: `${this.scope}-${this.sequence}`,
        type: TenantType.PRIMARY_SCHOOL,
        ...overrides,
      },
    });
    this.tenantIds.push(tenant.id);
    return tenant;
  }

  /** Creates an account in the state a working account is in (verified, active). */
  async createAccount(
    tenantId: string | null,
    role: UserRole,
    { password = FIXTURE_PASSWORD, ...overrides }: AccountOverrides = {},
  ): Promise<User> {
    return this.prisma.user.create({
      data: {
        id: createId(),
        tenantId,
        role,
        email: this.email(role.toLowerCase().replace('_', '-')),
        passwordHash: await bcrypt.hash(password, FIXTURE_BCRYPT_ROUNDS),
        firstName: 'Prénom',
        lastName: 'Nom',
        emailVerifiedAt: new Date(),
        ...overrides,
      },
    });
  }

  /** Signs in through the API; throws when the fixture account cannot. */
  async login(user: Pick<User, 'email'>, password = FIXTURE_PASSWORD): Promise<TestSession> {
    const res = await this.http.post('/api/auth/login').send({ email: user.email, password });
    if (res.status !== 200) {
      throw new Error(`Fixture login failed: ${res.status} ${JSON.stringify(res.body)}`);
    }
    return { accessToken: res.body.accessToken, refreshToken: res.body.refreshToken };
  }

  refresh(refreshToken: string): request.Test {
    return this.http.post('/api/auth/refresh').send({ refreshToken });
  }

  /** Waits for work the API does after answering (detached mails, disconnections). */
  async eventually<T>(read: () => T | Promise<T>, isDone: (value: T) => boolean): Promise<T> {
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    let value = await read();
    while (!isDone(value)) {
      if (Date.now() > deadline) {
        throw new Error(`Condition not met in ${POLL_TIMEOUT_MS} ms: ${JSON.stringify(value)}`);
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      value = await read();
    }
    return value;
  }

  mailsTo(address: string): SendEmailOptions[] {
    return this.outbox.filter((mail) => mail.to === address);
  }

  /** The single-use token carried by the last mail sent to an address, once it left. */
  async tokenMailedTo(address: string): Promise<string> {
    const mails = await this.eventually(
      () => this.mailsTo(address),
      (sent) => sent.length > 0,
    );
    const text = await render(mails[mails.length - 1]!.template, { plainText: true });
    const token = /token=([A-Za-z0-9_-]+)/.exec(text)?.[1];
    if (!token) throw new Error(`No token in the last mail to ${address}`);
    return token;
  }

  private get emailDomain(): string {
    return `@${this.scope}.test`;
  }
}
