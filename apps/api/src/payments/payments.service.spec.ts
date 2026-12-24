import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { DemoSchoolsService } from '../common/demo/demo-schools.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import { PaymentsService } from './payments.service';
import { MockGateway } from './gateway/mock.gateway';
import type { SubscriptionsService } from './subscriptions.service';

const admin: AuthenticatedUser = {
  id: 'a1',
  email: 'a@t.test',
  tenantId: 't1',
  role: UserRole.SCHOOL_ADMIN,
};

const plan = {
  id: 'plan1',
  code: 'std-monthly',
  name: 'Standard',
  interval: 'MONTHLY',
  price: new Prisma.Decimal('6.000'), // per student
  currency: 'TND',
  maxStudents: 200,
};

const STUDENT_COUNT = 10;

function makePrisma() {
  const prisma = {
    subscriptionPlan: { findFirst: vi.fn().mockResolvedValue(plan) },
    student: { count: vi.fn().mockResolvedValue(STUDENT_COUNT) },
    user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ locale: 'fr' }) },
    paymentTransaction: { create: vi.fn().mockResolvedValue({ id: 'tx1' }) },
    tenantSubscription: { create: vi.fn().mockResolvedValue({ id: 'sub1' }) },
  };
  return { ...prisma, $transaction: (work: (tx: typeof prisma) => unknown) => work(prisma) };
}

const config = { getOrThrow: () => 'http://localhost:3000' };

describe('PaymentsService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: PaymentsService;
  let gateway: MockGateway;

  beforeEach(() => {
    prisma = makePrisma();
    gateway = new MockGateway();
    service = new PaymentsService(
      prisma as unknown as PrismaService,
      config as never,
      { record: vi.fn() } as never,
      {} as SubscriptionsService,
      { isDemo: async () => false } as unknown as DemoSchoolsService,
      gateway,
    );
  });

  it('checkout requires a tenant', async () => {
    await expect(service.checkout('std-monthly', { ...admin, tenantId: null }, {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('checkout throws PLAN_NOT_FOUND for an unknown plan', async () => {
    prisma.subscriptionPlan.findFirst.mockResolvedValueOnce(null);
    await expect(service.checkout('nope', admin, {})).rejects.toBeInstanceOf(NotFoundException);
  });

  it('checkout bills per student: amount = price × active student count', async () => {
    const res = await service.checkout('std-monthly', admin, {});
    expect(res.orderNumber).toMatch(/^SUB/);
    expect(res.redirectUrl).toContain('mock=1');
    expect(res.studentCount).toBe(STUDENT_COUNT);
    expect(Number(res.amount)).toBeCloseTo(6 * STUDENT_COUNT, 3); // 60.000 TND
    const txArg = prisma.paymentTransaction.create.mock.calls[0]![0] as {
      data: { status: string; currency: string; amount: Prisma.Decimal };
    };
    expect(txArg.data.status).toBe('PENDING');
    expect(Number(txArg.data.amount)).toBeCloseTo(60, 3);
    expect(prisma.tenantSubscription.create).toHaveBeenCalled();
  });

  it('checkout rejects when the tenant has no students to bill', async () => {
    prisma.student.count.mockResolvedValueOnce(0);
    const err = (await service.checkout('std-monthly', admin, {}).catch((e) => e)) as BadRequestException;
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse()).toMatchObject({ code: 'NO_STUDENTS_TO_BILL' });
    expect(prisma.paymentTransaction.create).not.toHaveBeenCalled();
  });

  it('checkout rejects when the student count exceeds the tier cap', async () => {
    prisma.student.count.mockResolvedValueOnce(250); // > plan.maxStudents (200)
    const err = (await service.checkout('std-monthly', admin, {}).catch((e) => e)) as BadRequestException;
    expect(err).toBeInstanceOf(BadRequestException);
    // The web shows this sentence as it is: only the API knows both numbers.
    expect(err.getResponse()).toEqual({
      code: 'PLAN_STUDENT_LIMIT_EXCEEDED',
      message:
        'Cette formule est limitée à 200 élèves (vous en avez 250). Choisissez une formule plus large.',
    });
    expect(prisma.paymentTransaction.create).not.toHaveBeenCalled();
  });

  it('asks the bank for millimes, and brings back to the page that says the result', async () => {
    const asked = vi.spyOn(gateway, 'createPayment');
    prisma.subscriptionPlan.findFirst.mockResolvedValueOnce({
      ...plan,
      price: new Prisma.Decimal('4.055'),
    });
    const { orderNumber, amount } = await service.checkout('std-monthly', admin, {});
    expect(amount).toBe(40.55);
    expect(asked.mock.calls[0]![0]).toMatchObject({
      amountMillimes: 40550,
      currency: '788',
      returnUrl: `http://localhost:3000/fr/billing/subscription?order=${orderNumber}`,
    });
  });
});
