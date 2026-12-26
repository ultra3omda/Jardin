/** The till as the API answers it, for the tests of the screens that show it. */

export const movement = (overrides: object = {}) => ({
  id: 'mov-1',
  kind: 'INCOME',
  amount: 100,
  label: 'Facture 2026-000123, Yasmine Ben Ali',
  createdAt: '2026-10-05T09:30:00.000Z',
  createdByName: 'Nadia Trabelsi',
  paymentId: 'pay-1',
  expenseId: null,
  ...overrides,
});

const paidOut = movement({
  id: 'mov-2',
  kind: 'EXPENSE',
  amount: 25.5,
  label: 'Craies',
  createdAt: '2026-10-05T10:00:00.000Z',
  createdByName: 'Sami Gharbi',
  paymentId: null,
});

const session = {
  id: 'till-1',
  openedAt: '2026-10-05T07:05:00.000Z',
  openedByName: 'Nadia Trabelsi',
  openingFloat: 50,
  notes: null,
};

/** Opened with 50 dinars; 100 came in, 25,500 went out: 124,500 should be there. */
export const openTill = (overrides: object = {}) => ({
  ...session,
  status: 'OPEN',
  totalIncome: 100,
  totalExpense: 25.5,
  liveExpected: 124.5,
  movements: [paidOut, movement()],
  ...overrides,
});

/** The same, closed in the evening with the right count. */
export const closure = (overrides: object = {}) => ({
  ...session,
  status: 'CLOSED',
  closedAt: '2026-10-05T16:40:00.000Z',
  closedByName: 'Sami Gharbi',
  expectedAmount: 124.5,
  countedAmount: 124.5,
  variance: 0,
  ...overrides,
});

export const closureDetail = (overrides: object = {}) => ({
  ...closure(),
  totalIncome: 100,
  totalExpense: 25.5,
  movements: [paidOut, movement()],
  ...overrides,
});

export const closures = (items: unknown[], total = items.length) => ({
  items,
  total,
  page: 1,
  pageSize: 25,
});

/** 42,750 dinars of chalk, paid in cash to a supplier the school still works with. */
export const expense = (overrides: object = {}) => ({
  id: 'exp-1',
  category: 'Fournitures',
  amount: 42.75,
  paidAt: '2026-10-05T00:00:00.000Z',
  method: 'cash',
  reference: null,
  notes: null,
  supplierId: 'sup-1',
  supplierName: 'Papeterie centrale',
  isSupplierDeleted: false,
  recordedByName: 'Sami Gharbi',
  isInTill: true,
  isTillClosed: false,
  ...overrides,
});

export const expenses = (items: { amount: number }[], total = items.length) => ({
  items,
  total,
  page: 1,
  pageSize: 25,
  totalAmount: items.reduce((sum, { amount }) => sum + amount, 0),
});

export const supplier = (overrides: object = {}) => ({
  id: 'sup-1',
  name: 'Papeterie centrale',
  phone: '71 000 000',
  email: null,
  taxId: null,
  notes: null,
  expenseCount: 2,
  ...overrides,
});
