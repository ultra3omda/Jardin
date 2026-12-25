/** The forms about money under the ways out and the keyboard of a phone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Modal, TextInput } from 'react-native';

import { AboveKeyboard } from '@klasso/ui-mobile';
import ManageCaisseScreen from '@/app/(app)/manage/caisse';
import { goBack as leavePage, navigation } from '@/lib/test-utils/exits';
import { json, networkDown } from '@/lib/test-utils/fake-api';
import { useFakeClock, type Screen } from '@/lib/test-utils/render';
import { DIRECTION, backToFrench, listOf, openFor, type Routes } from './support/in-language';
import { partPaid, paymentOf } from './support/invoices';
import { LIST, NOW, READ, openIn } from './support/school-invoices';

const PAY = 'POST /api/billing/invoices/i1/payments';
const LINA = partPaid('i1', { studentName: 'Lina' });
const PAID = partPaid('i1', {
  studentName: 'Lina',
  paidAmount: 90,
  balance: 60,
  payments: [paymentOf('p1', 50), paymentOf('p2', 40)],
});

const RECEIVED = 'Paiement encaissé';
const NOBODY_KNOWS = 'Nous ne savons pas si le paiement est enregistré.';
const QUESTION = 'Fermer sans enregistrer ?';

const windowsOver = (screen: Screen) =>
  screen.root.findAll(({ type, props }) => (type as unknown) === Modal && props.visible === true);

/** The back button of the phone, over the sheet that is open. */
const goBack = (screen: Screen) => {
  const [sheet] = windowsOver(screen);
  return screen.run((sheet!.props as { onRequestClose: () => void }).onRequestClose);
};

beforeEach(() => useFakeClock(NOW));
afterEach(async () => {
  await backToFrench();
  jest.clearAllMocks();
});

describe('the back button of the phone', () => {
  const sendForty = async (answer: Routes[string]) => {
    const screen = await openIn('fr', {
      [LIST]: () => listOf(LINA),
      [READ]: () => json(200, LINA),
      [PAY]: answer,
    });
    await screen.press('Encaisser un paiement pour Lina, Facture 2027-000001');
    await screen.type('Montant', '40');
    await screen.press('Encaisser');
    return screen;
  };

  it('does not say that a payment just recorded would be lost', async () => {
    const screen = await sendForty(() => json(201, PAID));
    expect(screen.shows(RECEIVED)).toBe(true);

    await goBack(screen);

    expect(screen.shows(QUESTION)).toBe(false);
    expect(screen.shows(RECEIVED)).toBe(false);
  });

  it('waits, as the other ways out, for the answer to a payment on its way', async () => {
    let answer = (_: Response): void => undefined;
    const screen = await sendForty(() => new Promise((resolve) => (answer = resolve)));

    await goBack(screen);

    expect(screen.shows(QUESTION)).toBe(false);
    for (const wayOut of ['Fermer', 'Annuler']) {
      const { accessibilityState } = screen.byRole('button', wayOut).props;
      expect(accessibilityState).toMatchObject({ disabled: true });
    }
    await screen.run(() => answer(json(201, PAID)));
    expect(screen.shows(RECEIVED)).toBe(true);
  });

  it('does not say that a payment is not recorded when nobody knows', async () => {
    const screen = await sendForty(networkDown);
    expect(screen.shows(NOBODY_KNOWS)).toBe(true);

    await goBack(screen);

    expect(screen.shows(QUESTION)).toBe(false);
    expect(screen.shows(NOBODY_KNOWS)).toBe(false);
  });

  it('closes a new invoice without a question: what was typed is still there after', async () => {
    const screen = await openIn('fr');
    await screen.press('Nouvelle facture');
    await screen.type('Titre', 'Cantine de mars');

    await goBack(screen);
    expect(screen.shows(QUESTION)).toBe(false);

    await screen.press('Nouvelle facture');
    expect(screen.field('Titre').props.value).toBe('Cantine de mars');
  });
});

describe('the page of the cash desk', () => {
  const MOVEMENT = 'POST /api/cash-register/cash-1/movements';
  const LEAVE = 'Quitter sans enregistrer';
  const DESK = {
    id: 'cash-1',
    status: 'OPEN',
    openedAt: '2027-01-15T07:30:00.000Z',
    openedByName: null,
    openingFloat: 100,
    notes: null,
    totalIncome: 0,
    totalExpense: 0,
    liveExpected: 100,
    movements: [],
  };
  const openDesk = (routes: Routes = {}, desk: object | null = DESK) =>
    openFor({ language: 'fr', user: DIRECTION }, <ManageCaisseScreen />, {
      'GET /api/cash-register/current': () => json(200, desk),
      ...routes,
    });
  const writeMovement = async (screen: Screen) => {
    await screen.type('Montant (TND)', '7,25');
    await screen.type('Libellé', 'Craies');
  };

  it('keeps its fields above the keyboard', async () => {
    const screen = await openDesk();

    const all = (part: Screen['root'], kind: unknown) =>
      part.findAll(({ type }) => (type as unknown) === kind);
    const fieldsIn = (part: Screen['root']) =>
      all(part, TextInput).map(({ props }) => props.accessibilityLabel as string);
    const above = all(screen.root, AboveKeyboard).flatMap(fieldsIn);
    expect(above).toContain('Montant compté (TND)');
    expect(above).toEqual(fieldsIn(screen.root));
  });

  it('asks, once for all its forms, before what was typed is lost', async () => {
    const screen = await openDesk();
    await writeMovement(screen);
    await screen.type('Montant compté (TND)', '100');

    await screen.run(leavePage);
    expect(windowsOver(screen)).toHaveLength(1);
    expect(navigation.dispatch).not.toHaveBeenCalled();

    await screen.press(LEAVE);
    expect(navigation.dispatch).toHaveBeenCalledTimes(1);
  });

  it('asks before the float of the morning is lost', async () => {
    const screen = await openDesk({}, null);
    await screen.type("Fonds d'ouverture (TND)", '100');

    await screen.run(leavePage);

    expect(screen.shows(LEAVE)).toBe(true);
  });

  it.each([
    ['was recorded', () => json(201, { id: 'm1' })],
    ['may be recorded: nobody knows', networkDown],
  ])('is left at once after a movement that %s', async (_what, answer) => {
    const screen = await openDesk({ [MOVEMENT]: answer });
    await writeMovement(screen);
    await screen.press('Ajouter le mouvement');

    await screen.run(leavePage);

    expect(screen.shows(LEAVE)).toBe(false);
    expect(navigation.dispatch).toHaveBeenCalledTimes(1);
  });
});
