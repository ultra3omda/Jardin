/** Every field of the phone where an amount is typed, read the way the app writes amounts. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));

import { getLocales, type Locale } from 'expo-localization';

import ManageCaisseScreen from '@/app/(app)/manage/caisse';
import StaffFileScreen from '@/app/(app)/manage/hr';
import { formatAmount } from '@/lib/school/money';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { empty, json } from '@/lib/test-utils/fake-api';
import { useFakeClock, type Screen } from '@/lib/test-utils/render';
import { DIRECTION, backToFrench, listOf, openFor, type Routes } from './support/in-language';
import { partPaid } from './support/invoices';
import { LIST, NOW, READ, listening, openIn } from './support/school-invoices';
import { STAFF_ROUTES, contractOf, pageOf, payslipOf } from './support/staff-file';

const LINA = partPaid('i1', { studentName: 'Lina', amount: 5000, balance: 4950 });
const DESK = {
  id: 'cash-1',
  status: 'OPEN',
  openedAt: '2027-01-14T07:30:00.000Z',
  openedByName: null,
  openingFloat: 100,
  notes: null,
  totalIncome: 0,
  totalExpense: 0,
  liveExpected: 100,
  movements: [],
};
const ONE = '/api/hr/payslips/payslip-1';

const theFirst = (screen: Screen, name: string) =>
  screen.allByRole('button').find(({ props }) => {
    const label: unknown = props.accessibilityLabel;
    return typeof label === 'string' && label.startsWith(name);
  })?.props.accessibilityLabel as string;

async function openPayment(language = 'en', routes: Routes = {}, action = 'Record a payment for') {
  const lina = { [LIST]: () => listOf(LINA), [READ]: () => json(200, LINA) };
  const screen = await openIn(language, { ...lina, ...routes });
  await screen.press(theFirst(screen, action));
  return screen;
}

async function openInvoice() {
  const screen = await openIn('en');
  await screen.press('New invoice');
  return screen;
}

const openTill = (desk: object | null) =>
  openFor({ language: 'en', user: DIRECTION }, <ManageCaisseScreen />, {
    'GET /api/cash-register/current': () => (desk ? json(200, desk) : empty(200)),
  });

function openStaffFile(language: string, tab: string, routes: Routes = {}) {
  visit('/manage/hr', { tab });
  const known = Object.entries(STAFF_ROUTES).map(([route, answer]) => [
    route,
    () => json(200, answer()),
  ]);
  return openFor({ language, user: DIRECTION }, <StaffFileScreen />, {
    ...(Object.fromEntries(known) as Routes),
    'GET /api/hr/contracts': () => listOf(),
    'GET /api/hr/payslips': () => json(200, pageOf(payslipOf())),
    [`GET ${ONE}`]: () => json(200, payslipOf()),
    ...routes,
  });
}

async function openContract() {
  const screen = await openStaffFile('en', 'contracts');
  await screen.press('New contract');
  return screen;
}

async function openPayslip() {
  const screen = await openStaffFile('en', 'payslips');
  await screen.press(theFirst(screen, 'Open'));
  return screen;
}

/** A phone set to a region: its keypad has one key for the decimals. */
const phoneWithKey = (decimalSeparator: string) =>
  jest.mocked(getLocales).mockReturnValue([{ decimalSeparator } as Locale]);

beforeEach(() => {
  phoneWithKey('.');
  useFakeClock(NOW);
  visit('/manage/finance');
});
afterEach(backToFrench);

const FIELDS: [field: string, on: string, open: () => Promise<Screen>, send: string][] = [
  ['Amount', 'a payment', openPayment, 'Record'],
  ['Unit price', 'an invoice', openInvoice, 'Create'],
  ['Opening float (TND)', 'a cash desk to open', () => openTill(null), 'Open the cash desk'],
  ['Amount (TND)', 'a movement', () => openTill(DESK), 'Add the movement'],
  ['Amount counted (TND)', 'a count', () => openTill(DESK), 'Close the cash desk'],
  ['Basic salary (TND)', 'a contract', openContract, 'Create the contract'],
  ['Amount (TND)', 'a line of a payslip', openPayslip, 'Add'],
];

it.each(FIELDS)('« %s » of %s reads « 1,450 » in full', async (field, _on, open) => {
  const screen = await open();

  await screen.type(field, '1,450');

  expect(screen.texts()).toContain(formatAmount(1450));
});

it.each(FIELDS)('« %s » of %s says that a fourth decimal is one too many', async (...row) => {
  const [field, , open, send] = row;
  const screen = await open();

  await screen.type(field, '10.1234');
  await screen.press(send);

  expect(screen.shows('An amount has three decimals at most.')).toBe(true);
});

describe('a payment', () => {
  const PAY = 'POST /api/billing/invoices/i1/payments';
  const paying = () => listening(() => json(201, { ...LINA, payments: [] }));

  it.each([
    ['en', '1,250.500', 'Record a payment for', 'Amount', 'Record'],
    ['es', '1.250,500', 'Registrar un pago de', 'Importe', 'Registrar'],
    ['ar', '1.250,500', 'تسجيل دفعة', 'المبلغ', 'تسجيل'],
    ['fr', '1 250,500', 'Encaisser un paiement pour', 'Montant', 'Encaisser'],
  ])('typed in %s as the app writes it is sent in full', async (language, typed, ...names) => {
    const [action, field, send] = names;
    phoneWithKey(language === 'en' ? '.' : ',');
    const { bodies, route } = paying();
    const screen = await openPayment(language, { [PAY]: route }, action);

    await screen.type(field, typed);
    await screen.press(send);

    expect(bodies()).toEqual([{ amount: 1250.5, method: 'cash' }]);
  });

  it('keeps its decimals on a French phone, whose keypad has a comma and no point', async () => {
    phoneWithKey(',');
    const { bodies, route } = paying();
    const screen = await openPayment('en', { [PAY]: route });

    await screen.type('Amount', '120,500');
    expect(screen.texts()).toContain(formatAmount(120.5));
    await screen.press('Record');

    expect(bodies()).toEqual([{ amount: 120.5, method: 'cash' }]);
  });
});

describe('the salary of a contract', () => {
  const CONTRACT = contractOf({ baseSalary: '950.125' });
  const SAVE = 'PATCH /api/hr/contracts/contract-1';

  it('opens as the app writes it, and is worth the same once something else is corrected', async () => {
    phoneWithKey(',');
    const { bodies, route } = listening(() => json(200, CONTRACT));
    const screen = await openStaffFile('es', 'contracts', {
      'GET /api/hr/contracts': () => listOf(CONTRACT),
      [SAVE]: route,
    });

    await screen.press(theFirst(screen, 'Editar'));
    expect(screen.field('Salario al inicio del contrato (TND)').props.value).toBe('950,125');
    await screen.type('Horas por semana', '30');
    await screen.press('Guardar');
    expect(bodies()).toEqual([{ weeklyHours: 30 }]);
  });
});
