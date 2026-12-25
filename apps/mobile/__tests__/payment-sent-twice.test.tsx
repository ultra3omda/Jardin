/** A payment whose answer was lost: it is looked for, sent again if need be, and counted once. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));

import { visit } from '@/lib/test-utils/expo-router-mock';
import { json, networkDown } from '@/lib/test-utils/fake-api';
import { useFakeClock } from '@/lib/test-utils/render';
import { backToFrench } from './support/in-language';
import { paymentOf } from './support/invoices';
import { PAY, lina, openPayment, paid } from './support/payment-sheet';
import { NOW, READ, inFrench, listening } from './support/school-invoices';

beforeEach(() => {
  useFakeClock(NOW);
  visit('/manage/finance');
});
afterEach(backToFrench);

describe('a payment whose answer was lost', () => {
  it('is recorded once, however often it is sent', async () => {
    let now = lina();
    const { calls, route } = listening(() => {
      now = paid(paymentOf('p2', 100));
      return networkDown();
    });
    const screen = await openPayment({ [READ]: () => json(200, now), [PAY]: route });

    await screen.press('Encaisser');
    expect(screen.shows('Nous ne savons pas si le paiement est enregistré.')).toBe(true);
    expect(screen.field('Montant').props.editable).toBe(false);

    await screen.press('Encaisser');
    expect(calls).toHaveLength(1);
    expect(screen.shows(`${inFrench(100)} reçus pour la facture 2027-000001.`)).toBe(true);
  });

  it('is sent again when it was lost on the way', async () => {
    const { bodies, route } = listening((nth) =>
      nth === 1 ? networkDown() : json(201, paid(paymentOf('p2', 40))),
    );
    const screen = await openPayment({ [PAY]: route });

    await screen.type('Montant', '40');
    await screen.press('Encaisser');
    await screen.press('Encaisser');

    expect(bodies()).toEqual([
      { amount: 40, method: 'cash' },
      { amount: 40, method: 'cash' },
    ]);
    expect(screen.shows('Paiement encaissé')).toBe(true);
  });

  it('is found when the first one arrived after all', async () => {
    let now = lina();
    const { calls, route } = listening((nth) => {
      if (nth === 1) return networkDown();
      now = paid(paymentOf('p2', 100));
      return json(409, { code: 'DUPLICATE_PAYMENT', message: 'Déjà enregistré.' });
    });
    const screen = await openPayment({ [READ]: () => json(200, now), [PAY]: route });

    await screen.press('Encaisser');
    await screen.press('Encaisser');

    expect(calls).toHaveLength(2);
    expect(screen.shows(`${inFrench(100)} reçus pour la facture 2027-000001.`)).toBe(true);
  });

  it('stays in doubt as long as the invoice cannot be read again', async () => {
    let isReadable = true;
    const { calls, route } = listening(() => {
      isReadable = false;
      return networkDown();
    });
    const screen = await openPayment({
      [READ]: () => (isReadable ? json(200, lina()) : json(429, {})),
      [PAY]: route,
    });

    await screen.press('Encaisser');
    await screen.press('Encaisser');

    expect(calls).toHaveLength(1);
    expect(screen.shows('Nous ne savons pas si le paiement est enregistré.')).toBe(true);
    expect(screen.shows("Le paiement n'est pas enregistré.")).toBe(false);
  });
});

describe('a payment that the phone sent again by itself', () => {
  const ONCE = "Ce paiement était déjà enregistré : il n'est compté qu'une fois.";
  /** The API refuses the second one, and says which one it has. */
  const twice = () =>
    json(409, {
      code: 'DUPLICATE_PAYMENT',
      message: 'Déjà enregistré.',
      payment: { id: 'p2', amount: 100, invoiceNumber: '2027-000001' },
    });

  it('is said to be recorded, counted once, with its receipt', async () => {
    let now = lina();
    const { calls, route } = listening(() => {
      now = paid(paymentOf('p2', 100));
      return twice();
    });
    const screen = await openPayment({ [READ]: () => json(200, now), [PAY]: route });

    await screen.press('Encaisser');

    expect(calls).toHaveLength(1);
    expect(screen.shows('Paiement encaissé')).toBe(true);
    expect(screen.shows(`${inFrench(100)} reçus pour la facture 2027-000001.`)).toBe(true);
    expect(screen.shows(ONCE)).toBe(true);
    expect(screen.shows('La facture est entièrement payée.')).toBe(true);
    expect(screen.shows("Ce paiement vient d'être enregistré.")).toBe(false);
    expect(screen.shows('Ouvrir le reçu')).toBe(true);
  });

  it('is looked for again as long as the invoice cannot be read, never sent again', async () => {
    let read = () => json(200, lina());
    const { calls, route } = listening(() => {
      read = () => json(429, {});
      return twice();
    });
    const screen = await openPayment({ [READ]: () => read(), [PAY]: route });

    await screen.press('Encaisser');
    expect(screen.shows('il ne sera pas compté deux fois.')).toBe(true);
    read = () => json(200, paid(paymentOf('p2', 100)));
    await screen.press('Encaisser');

    expect(calls).toHaveLength(1);
    expect(screen.shows(ONCE)).toBe(true);
  });

  it('is another one when the sheet knew the first: it is not taken, and stays typed', async () => {
    const first = lina({
      paidAmount: 90,
      balance: 60,
      payments: [paymentOf('p1', 50), paymentOf('p2', 40)],
    });
    const screen = await openPayment({ [READ]: () => json(200, first), [PAY]: twice });

    await screen.type('Montant', '40');
    await screen.press('Encaisser');

    expect(screen.shows('Pour en ajouter un autre du même montant, attendez')).toBe(true);
    expect(screen.field('Montant').props).toMatchObject({ value: '40', editable: true });
    expect(screen.shows(ONCE)).toBe(false);
    expect(screen.shows('Paiement encaissé')).toBe(false);
  });
});
