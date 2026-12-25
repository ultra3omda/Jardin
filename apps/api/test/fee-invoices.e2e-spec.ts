/**
 * What links an instalment to its invoice, on a real database: an invoice paid,
 * reopened or cancelled moves the instalment with it, and an instalment is
 * invoiced once whatever the number of clicks.
 */
import { randomUUID } from 'node:crypto';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FeeCategory, Locale, Sex, TenantType, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';

import { FIXTURE_PASSWORD } from './support/accounts-harness';

const RUN = randomUUID().slice(0, 8);
const SLUG = `fee-invoices-${RUN}`;
const SCHOOL_YEAR = '2025-2026';

describe('An instalment and its invoice (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantId: string;
  let studentId: string;
  let token: string;
  let assignmentId: string;
  let installmentIds: string[];

  const send = (method: 'get' | 'post' | 'delete', path: string) =>
    request(app.getHttpServer())[method](path).set('Authorization', `Bearer ${token}`);
  const invoiceFor = async (installmentId: string): Promise<string> =>
    (await send('post', `/api/billing/installments/${installmentId}/invoice`).expect(201)).body
      .invoiceId;
  const pay = (invoiceId: string, amount: number) =>
    send('post', `/api/billing/invoices/${invoiceId}/payments`)
      .send({ amount, method: 'cheque', reference: '0001' })
      .expect(201);
  const unpaidIds = async (): Promise<string[]> =>
    (await send('get', '/api/billing/unpaid').expect(200)).body.map(
      (row: { installmentId: string }) => row.installmentId,
    );
  const assignment = () =>
    prisma.feeAssignment.findUniqueOrThrow({
      where: { id: assignmentId },
      include: { installments: { orderBy: { label: 'asc' } } },
    });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.setGlobalPrefix('api', { exclude: ['health'] });
    await app.init();
    prisma = moduleRef.get(PrismaService);

    const tenant = await prisma.tenant.create({
      data: {
        id: randomUUID(),
        name: 'Fee invoices',
        slug: SLUG,
        type: TenantType.KINDERGARTEN,
        locale: Locale.fr,
      },
    });
    tenantId = tenant.id;
    const email = `direction@${SLUG}.test`;
    await prisma.user.create({
      data: {
        id: randomUUID(),
        tenantId,
        email,
        passwordHash: await bcrypt.hash(FIXTURE_PASSWORD, 4),
        firstName: 'Direction',
        lastName: 'E2E',
        role: UserRole.SCHOOL_ADMIN,
        emailVerifiedAt: new Date(),
      },
    });
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: FIXTURE_PASSWORD })
      .expect(200);
    token = login.body.accessToken;

    const student = await prisma.student.create({
      data: {
        id: randomUUID(),
        tenantId,
        firstName: 'Lina',
        lastName: 'Trabelsi',
        dateOfBirth: new Date('2021-04-02'),
        sex: Sex.F,
        classroom: 'Petite section',
        parentEmail: `parent@${SLUG}.test`,
      },
    });
    studentId = student.id;
  });

  afterAll(async () => {
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await app.close();
  });

  // A fresh fee of 300 TND in 3 instalments for each case.
  beforeEach(async () => {
    const feeType = await prisma.feeType.create({
      data: {
        id: randomUUID(),
        tenantId,
        name: 'Scolarité',
        category: FeeCategory.STANDARD,
        defaultAmount: 300,
        schoolYear: SCHOOL_YEAR,
      },
    });
    assignmentId = randomUUID();
    installmentIds = [randomUUID(), randomUUID(), randomUUID()];
    await prisma.feeAssignment.create({
      data: {
        id: assignmentId,
        tenantId,
        studentId,
        feeTypeId: feeType.id,
        schoolYear: SCHOOL_YEAR,
        totalAmount: 300,
        installments: {
          create: installmentIds.map((id, i) => ({
            id,
            tenantId,
            label: `Tranche ${i + 1}`,
            dueDate: new Date(Date.UTC(2025, 9 + i, 5)),
            amount: 100,
          })),
        },
      },
    });
  });

  it('leaves the unpaid list when its invoice is settled', async () => {
    const [first] = installmentIds;
    await pay(await invoiceFor(first), 100);

    expect(await unpaidIds()).not.toContain(first);
    const after = await assignment();
    expect(after.installments[0].status).toBe('PAID');
    expect(after.status).toBe('PARTIAL');
  });

  it('settles the whole fee with its last invoice', async () => {
    for (const id of installmentIds) await pay(await invoiceFor(id), 100);

    expect((await assignment()).status).toBe('PAID');
  });

  it('stays unpaid while its invoice is only partly paid', async () => {
    const [first] = installmentIds;
    await pay(await invoiceFor(first), 40);

    expect(await unpaidIds()).toContain(first);
    expect((await assignment()).status).toBe('DUE');
  });

  it('can be invoiced again once its invoice is cancelled', async () => {
    const [first] = installmentIds;
    const invoiceId = await invoiceFor(first);
    await send('delete', `/api/billing/invoices/${invoiceId}`).expect(204);

    expect(await unpaidIds()).toContain(first);
    expect(await invoiceFor(first)).not.toBe(invoiceId);
  });

  it('is invoiced once, however many clicks', async () => {
    const [first] = installmentIds;
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => send('post', `/api/billing/installments/${first}/invoice`)),
    );

    expect(answers.filter((a) => a.status === 201)).toHaveLength(1);
    const { installments } = await assignment();
    const invoices = await prisma.invoice.findMany({
      where: { tenantId, dueDate: installments[0].dueDate, status: 'PENDING' },
      include: { items: true },
    });
    const mine = invoices.filter((invoice) => invoice.id === installments[0].invoiceId);
    expect(mine).toHaveLength(1);
    expect(mine[0].items.map((item) => [item.label, Number(item.amount)])).toEqual([
      ['Scolarité — Tranche 1', 100],
    ]);
    // No orphan invoice from the refused clicks.
    const linked = await prisma.feeInstallment.findMany({
      where: { tenantId, invoiceId: { not: null } },
    });
    const all = await prisma.invoice.count({ where: { tenantId, status: 'PENDING' } });
    expect(all).toBeLessThanOrEqual(linked.length);
  });
});
