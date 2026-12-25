/** Invoices as the API answers them, for the tests of the screens that show them. */

const CREATED_AT = '2026-10-01T08:00:00.000Z';

export const line = (overrides: object = {}) => ({
  id: 'line-1',
  invoiceId: 'inv-1',
  label: 'Frais de scolarité',
  quantity: 1,
  unitPrice: 350.5,
  amount: 350.5,
  ...overrides,
});

export const payment = (overrides: object = {}) => ({
  id: 'pay-1',
  invoiceId: 'inv-1',
  amount: 100,
  method: 'cash',
  reference: null,
  notes: null,
  paidAt: '2026-10-05T09:30:00.000Z',
  recordedByName: 'Nadia Trabelsi',
  isInTill: true,
  ...overrides,
});

/** 350,500 dinars to pay before the end of October, for Yasmine. */
export const invoice = (overrides: object = {}) => ({
  id: 'inv-1',
  tenantId: 't1',
  number: '2026-000123',
  studentId: 's1',
  studentName: 'Yasmine Ben Ali',
  className: 'CP A',
  title: 'Scolarité d’octobre',
  amount: 350.5,
  paidAmount: 0,
  balance: 350.5,
  currency: 'TND',
  status: 'PENDING',
  isOverdue: false,
  dueDate: '2026-10-31T00:00:00.000Z',
  paidAt: null,
  notes: null,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  items: [line()],
  payments: [],
  ...overrides,
});

/** The same, late, with 100 dinars already received. */
export const partPaid = (overrides: object = {}) =>
  invoice({
    status: 'PARTIAL',
    paidAmount: 100,
    balance: 250.5,
    isOverdue: true,
    payments: [payment()],
    ...overrides,
  });

export const settled = (overrides: object = {}) =>
  invoice({
    status: 'PAID',
    paidAmount: 350.5,
    balance: 0,
    paidAt: '2026-10-05T09:30:00.000Z',
    payments: [payment({ amount: 350.5 })],
    ...overrides,
  });

export const pageOf = (items: unknown[], total = items.length) => ({
  items,
  total,
  page: 1,
  pageSize: 25,
});

export const totals = (overrides: object = {}) => ({
  totalBilled: 1450.5,
  totalPaid: 600,
  totalPending: 500,
  totalOverdue: 350.5,
  pendingCount: 3,
  overdueCount: 2,
  ...overrides,
});
