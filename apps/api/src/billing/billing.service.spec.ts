/* eslint-disable @typescript-eslint/no-explicit-any */
import { Test } from '@nestjs/testing';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../common/prisma/prisma.service';
import { BillingService } from './billing.service';
import { InvoiceFilter } from './dto/invoice-query.dto';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const TENANT_A = 'tenant_A';
const TENANT_B = 'tenant_B';

function dec(value: number): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

function makeInvoice(overrides: Partial<{
  id: string;
  tenantId: string;
  studentId: string | null;
  title: string;
  amount: Prisma.Decimal;
  currency: string;
  status: InvoiceStatus;
  dueDate: Date;
  paidAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  items: any[];
  payments: any[];
}> = {}) {
  return {
    id: 'inv_1',
    tenantId: TENANT_A,
    number: '2025-000001',
    studentId: null,
    student: null,
    title: 'Facture T1',
    amount: dec(350),
    currency: 'TND',
    status: InvoiceStatus.PENDING,
    dueDate: new Date('2025-10-31'),
    paidAt: null,
    notes: null,
    createdAt: new Date('2025-09-01'),
    updatedAt: new Date('2025-09-01'),
    items: [],
    payments: [],
    ...overrides,
  };
}

function makePayment(amount: number, id = 'pay_0') {
  return {
    id,
    invoiceId: 'inv_1',
    amount: dec(amount),
    method: 'cash',
    reference: null,
    notes: null,
    paidAt: new Date(),
  };
}

// ─── Prisma mock ─────────────────────────────────────────────────────────────

function buildPrismaMock() {
  return {
    invoice: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      aggregate: vi.fn(),
    },
    tenant: {
      findFirst: vi.fn().mockResolvedValue({ name: 'École Démo' }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({ timezone: 'Africa/Tunis' }),
    },
    payment: {
      aggregate: vi.fn(),
    },
  };
}

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('BillingService', () => {
  let service: BillingService;
  let prisma: ReturnType<typeof buildPrismaMock>;

  beforeEach(async () => {
    prisma = buildPrismaMock();

    const module = await Test.createTestingModule({
      providers: [
        BillingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(BillingService);
  });

  // ─── findAll ───────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('returns invoices scoped to tenantId', async () => {
      const inv = makeInvoice();
      prisma.invoice.findMany.mockResolvedValueOnce([inv]);
      prisma.invoice.count.mockResolvedValueOnce(1);

      const result = await service.findAll(TENANT_A, { page: 1, pageSize: 20 });

      expect(result.total).toBe(1);
      expect(result.items[0].tenantId).toBe(TENANT_A);
    });

    it('returns empty list when tenant has no invoices', async () => {
      prisma.invoice.findMany.mockResolvedValueOnce([]);
      prisma.invoice.count.mockResolvedValueOnce(0);

      const result = await service.findAll(TENANT_B, {});

      expect(result.items).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    // What each filter finds in a database: test/invoice-amounts.e2e-spec.ts.
    it('says "late" next to the status, never in its place', async () => {
      const inv = makeInvoice({ status: InvoiceStatus.OVERDUE, payments: [makePayment(100)] });
      prisma.invoice.findMany.mockResolvedValueOnce([inv]);
      prisma.invoice.count.mockResolvedValueOnce(1);

      const result = await service.findAll(TENANT_A, { status: InvoiceFilter.OVERDUE });

      expect(result.items[0]).toMatchObject({ status: 'PARTIAL', isOverdue: true, balance: 250 });
    });

    it('returns correct pagination metadata', async () => {
      prisma.invoice.findMany.mockResolvedValueOnce([]);
      prisma.invoice.count.mockResolvedValueOnce(50);

      const result = await service.findAll(TENANT_A, { page: 3, pageSize: 10 });

      expect(result.page).toBe(3);
      expect(result.pageSize).toBe(10);
      expect(result.total).toBe(50);
    });
  });

  // ─── myInvoices ────────────────────────────────────────────────────────────

  describe('myInvoices', () => {
    const parentUser = { id: 'u_parent', email: 'p@demo.tn', tenantId: TENANT_A, role: 'PARENT' as const };

    it('returns invoices for the parent children only', async () => {
      prisma.invoice.findMany.mockResolvedValueOnce([makeInvoice({ studentId: 's1' })]);
      const res = await service.myInvoices(parentUser);
      expect(res.total).toBe(1);
      expect(prisma.invoice.findMany.mock.calls[0][0].where).toEqual({
        tenantId: TENANT_A,
        student: { parentRelations: { some: { parentUserId: 'u_parent' } } },
      });
    });
  });

  // ─── getDashboardStats ─────────────────────────────────────────────────────

  describe('getDashboardStats', () => {
    // The figures themselves: test/invoice-amounts.e2e-spec.ts.
    beforeEach(() => {
      prisma.invoice.aggregate.mockResolvedValue({ _sum: { amount: null }, _count: 0 });
      prisma.payment.aggregate.mockResolvedValue({ _sum: { amount: null } });
    });

    it('returns zeros when no invoices exist', async () => {

      const stats = await service.getDashboardStats(TENANT_A);

      expect(stats.totalBilled).toBe(0);
      expect(stats.totalPaid).toBe(0);
      expect(stats.totalPending).toBe(0);
      expect(stats.totalOverdue).toBe(0);
      expect(stats.overdueCount).toBe(0);
      expect(stats.pendingCount).toBe(0);
    });

    it('asks every figure for the given school only, payments included', async () => {
      await service.getDashboardStats(TENANT_B);

      const asked = [
        ...prisma.invoice.aggregate.mock.calls.map(([{ where }]) => where),
        ...prisma.payment.aggregate.mock.calls.map(([{ where }]) => where.invoice),
      ];
      expect(asked.length).toBeGreaterThan(4);
      for (const where of asked) expect(JSON.stringify(where)).toContain(TENANT_B);
    });
  });
});
