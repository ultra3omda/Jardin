/** The cash desk in V8: a statement in ink, a verdict in words, and a hand that is told. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ManageCaisseScreen from '@/app/(app)/manage/caisse';
import { DEFAULT_THEME, semantic, statusColors } from '@klasso/ui-mobile';
import { formatAmount } from '@/lib/school/money';
import { json } from '@/lib/test-utils/fake-api';
import { pressTwice } from '@/lib/test-utils/press-twice';
import { DIRECTION, backToFrench, openFor, type Routes } from './support/in-language';
import { inkOf, lookOfButton, paintedBehind, pulses } from './support/look';

const movement = (id: string, rest: object) => ({
  id,
  kind: 'INCOME',
  amount: 30.25,
  label: 'Vente de goûters',
  createdAt: '2027-01-15T08:05:00.000Z',
  createdByName: 'Sami Trabelsi',
  paymentId: null,
  expenseId: null,
  ...rest,
});

const DESK = {
  id: 'cash-1',
  status: 'OPEN',
  openedAt: '2027-01-15T07:30:00.000Z',
  openedByName: 'Amel Ben Salah',
  openingFloat: 100.5,
  notes: null,
  totalIncome: 30.25,
  totalExpense: 7.5,
  liveExpected: 123.25,
  movements: [
    movement('m2', { kind: 'EXPENSE', amount: 7.5, label: 'Craies' }),
    movement('m1', {}),
  ],
};

const CLOSED = {
  id: 'cash-1',
  status: 'CLOSED',
  expectedAmount: 123.25,
  countedAmount: 123.25,
  variance: 0,
};

const ADD = 'POST /api/cash-register/cash-1/movements';
const CLOSE = 'POST /api/cash-register/cash-1/close';
const CLOSING =
  'Une fois la caisse clôturée, plus aucun mouvement ne peut y être ajouté et le montant compté ne peut plus être corrigé.';

const open = (routes: Routes = {}) =>
  openFor({ language: 'fr', user: DIRECTION }, <ManageCaisseScreen />, {
    'GET /api/cash-register/current': () => json(200, DESK),
    ...routes,
  });

/** A route that counts what it is sent. */
function counting(answer: () => Response) {
  const sent: unknown[] = [];
  const route = ({ body }: { body: unknown }) => {
    sent.push(body);
    return answer();
  };
  return { sent, route };
}

afterEach(async () => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  await backToFrench();
});

describe('the statement of the cash desk', () => {
  it('writes every amount in ink, what came in like what went out', async () => {
    const screen = await open();

    const written = [
      formatAmount(100.5),
      formatAmount(30.25),
      formatAmount(7.5),
      formatAmount(123.25),
      formatAmount(-30.25).replace('-', '+'),
      formatAmount(-7.5),
    ];
    for (const amount of written) expect(inkOf(screen, amount)).toBe(semantic.text);
  });

  it('says that it is open with a chip, and not as good news', async () => {
    const screen = await open();

    expect(paintedBehind(screen, 'Caisse ouverte')).toBe(statusColors.info.bg);
  });
});

describe('the count', () => {
  it.each([
    ['123,25', 'Le compte est juste', statusColors.positive.bg],
    ['120', `Manquant : ${formatAmount(3.25)}`, statusColors.caution.bg],
    ['125,25', `Excédent : ${formatAmount(2)}`, statusColors.caution.bg],
  ])('of %s says « %s » in words, on the colour of its meaning', async (typed, verdict, colour) => {
    const screen = await open();

    await screen.type('Montant compté (TND)', typed);

    expect(paintedBehind(screen, verdict)).toBe(colour);
  });

  it('is read out with what was expected once the cash desk is closed', async () => {
    const screen = await open({ [CLOSE]: () => json(201, CLOSED) });

    await screen.type('Montant compté (TND)', '123,25');
    await screen.press('Clôturer la caisse');

    const [result] = screen.allByRole('alert');
    expect(result).toBeDefined();
    expect(paintedBehind(screen, 'Le compte est juste')).toBe(statusColors.positive.bg);
    expect(screen.shows(`Attendu : ${formatAmount(123.25)}.`)).toBe(true);
  });
});

describe('closing the cash desk', () => {
  it('says what can no longer be changed, and leaves the filled button to the movements', async () => {
    const screen = await open();

    expect(screen.shows(CLOSING)).toBe(true);
    expect(lookOfButton(screen, 'Clôturer la caisse').backgroundColor).toBe(semantic.card);
    expect(lookOfButton(screen, 'Ajouter le mouvement').backgroundColor).toBe(
      DEFAULT_THEME.primary,
    );
  });

  it('warns the hand once, and sends the count once, when the button is pressed twice', async () => {
    const felt = pulses();
    const { sent, route } = counting(() => json(201, CLOSED));
    const screen = await open({ [CLOSE]: route });
    await screen.type('Montant compté (TND)', '123,25');

    await pressTwice(screen, 'Clôturer la caisse');

    expect(sent).toEqual([{ countedAmount: 123.25 }]);
    expect(felt).toEqual(['warning']);
  });

  it('does not warn the hand for a press that closes nothing', async () => {
    const felt = pulses();
    const { sent, route } = counting(() => json(201, CLOSED));
    const screen = await open({ [CLOSE]: route });

    await screen.press('Clôturer la caisse');
    expect(screen.shows('Tapez un montant, par exemple 120,500.')).toBe(true);
    // A difference without its reason is not sent either.
    await screen.type('Montant compté (TND)', '120');
    await pressTwice(screen, 'Clôturer la caisse');

    expect(sent).toEqual([]);
    expect(felt).toEqual([]);
  });
});

describe('a movement that is recorded', () => {
  it('is felt once under the finger, and sent once when the button is pressed twice', async () => {
    const felt = pulses();
    const { sent, route } = counting(() => json(201, DESK.movements[1]));
    const screen = await open({ [ADD]: route });
    await screen.type('Montant (TND)', '7,25');
    await screen.type('Libellé', 'Craies');

    await pressTwice(screen, 'Ajouter le mouvement');

    expect(sent).toHaveLength(1);
    expect(felt).toEqual(['success']);
  });

  it('is not felt when it is refused', async () => {
    const felt = pulses();
    const screen = await open({ [ADD]: () => json(409, { code: 'ANY', message: 'Refusé.' }) });
    await screen.type('Montant (TND)', '7,25');
    await screen.type('Libellé', 'Craies');

    await screen.press('Ajouter le mouvement');

    expect(screen.shows("Le mouvement n'est pas ajouté.")).toBe(true);
    expect(felt).toEqual([]);
  });
});
