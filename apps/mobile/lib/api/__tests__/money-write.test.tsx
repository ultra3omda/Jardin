/** What a write about money does to the screens, and when nobody knows whether it was done. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { endSession, openSession } from '@/lib/auth/session';
import { installFakeApi, json, networkDown } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';
import { useBillingStats } from '../billing';
import { useCurrentSession } from '../cash-register';
import { ApiError, fetchApi } from '../client';
import { mayBeRecorded, useMoneyWrite } from '../money-write';

const STATS = 'GET /api/billing/stats';
const CASH_DESK = 'GET /api/cash-register/current';
const PAY = 'POST /api/pay';

let write: ReturnType<typeof useMoneyWrite<void, unknown>>;

function Screen() {
  useBillingStats();
  useCurrentSession('STAFF');
  write = useMoneyWrite(() => fetchApi('/api/pay', { method: 'POST' }));
  return null;
}

beforeEach(() => openSession(sessionOf({ ...TEACHER, role: 'STAFF' }, 'current')));
afterEach(() => endSession(null));

it.each([
  ['recorded', () => json(201, {})],
  ['refused', () => json(409, { code: 'INVOICE_ALREADY_PAID' })],
  ['cut off', networkDown],
])('reads the invoices and the cash desk again once a payment is %s', async (_, answer) => {
  const api = installFakeApi({
    [STATS]: () => json(200, {}),
    [CASH_DESK]: () => json(200, null),
    [PAY]: answer,
  });
  const screen = await render(
    <WithQueries>
      <Screen />
    </WithQueries>,
  );

  await screen.run(() => write.mutateAsync().then(undefined, () => undefined) as Promise<void>);

  expect(api.callsTo(STATS)).toHaveLength(2);
  expect(api.callsTo(CASH_DESK)).toHaveLength(2);
});

it.each([
  ['without an answer', new ApiError(0, 'Connexion impossible', 'NETWORK_ERROR'), true],
  ['with the page of a server on the way', new ApiError(502, 'Bad gateway'), true],
  ['with a refusal of the API', new ApiError(409, 'Déjà réglée', 'INVOICE_ALREADY_PAID'), false],
  ['with an answer of the bank', new ApiError(502, 'Banque', 'PAYMENT_GATEWAY_FAILED'), false],
  ['before it was sent', new Error('Unexpected'), false],
])('knows whether it may be recorded when it ends %s', (_, error, expected) => {
  expect(mayBeRecorded(error)).toBe(expected);
});
