/** The API sends amounts as text (Prisma Decimal): '12.500'. Screens add and format numbers. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { empty, installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';
import { endSession, openSession } from '@/lib/auth/session';
import { formatAmount } from '@/lib/school/money';
import {
  sumByKind,
  useCloseSession,
  useCurrentSession,
  type CashSession,
  type CloseSessionResult,
} from '../cash-register';

const STAFF = { ...TEACHER, id: 'user-staff', role: 'STAFF' as const };

const OPEN_SESSION = {
  id: 'cash-1',
  openingFloat: '100.5',
  status: 'OPEN',
  liveExpected: 143.25,
  movements: [
    { id: 'm1', kind: 'INCOME', amount: '30.25', label: 'Cantine' },
    { id: 'm2', kind: 'INCOME', amount: '20', label: 'Sortie' },
    { id: 'm3', kind: 'EXPENSE', amount: '7.5', label: 'Craies' },
  ],
};

let current: CashSession | null | undefined;
let close: ReturnType<typeof useCloseSession>;

function CashRegister() {
  current = useCurrentSession('STAFF').data;
  close = useCloseSession();
  return null;
}

const open = () =>
  render(
    <WithQueries>
      <CashRegister />
    </WithQueries>,
  );

beforeEach(async () => {
  current = undefined;
  await openSession(sessionOf(STAFF, 'current'));
});

afterEach(() => endSession(null));

it('reads the amounts of the open session as numbers', async () => {
  installFakeApi({ 'GET /api/cash-register/current': () => json(200, OPEN_SESSION) });

  await open();

  expect(current).not.toBeNull();
  expect(formatAmount(current?.openingFloat ?? NaN)).toBe('100,500\u00a0TND');
  expect(formatAmount(sumByKind(current?.movements ?? [], 'INCOME'))).toBe('50,250\u00a0TND');
  expect(formatAmount(sumByKind(current?.movements ?? [], 'EXPENSE'))).toBe('7,500\u00a0TND');
});

it('understands that no session is open when the API answers with an empty body', async () => {
  installFakeApi({ 'GET /api/cash-register/current': () => empty(200) });

  await open();

  expect(current).toBeNull();
});

it('reads the result of a closure as numbers', async () => {
  installFakeApi({
    'GET /api/cash-register/current': () => json(200, OPEN_SESSION),
    'POST /api/cash-register/cash-1/close': () =>
      json(201, {
        id: 'cash-1',
        status: 'CLOSED',
        expectedAmount: '143.25',
        countedAmount: '140',
        variance: '-3.25',
      }),
  });
  const screen = await open();

  let result: CloseSessionResult | undefined;
  await screen.run(async () => {
    result = await close.mutateAsync({ sessionId: 'cash-1', countedAmount: 140 });
  });

  expect(result).toMatchObject({ expectedAmount: 143.25, countedAmount: 140, variance: -3.25 });
});
