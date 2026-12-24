/** What comes in on the phone: a payment recorded once, whatever happens to its answer. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));

import { visit } from '@/lib/test-utils/expo-router-mock';
import { json, networkDown } from '@/lib/test-utils/fake-api';
import { pressTwice } from '@/lib/test-utils/press-twice';
import { useFakeClock } from '@/lib/test-utils/render';
import { backToFrench, listOf, type Routes } from './support/in-language';
import { NUMBER_IN_ARABIC, partPaid, paymentOf } from './support/invoices';
import {
  LIST,
  NOW,
  READ,
  expectArabic,
  inArabic,
  inFrench,
  listening,
  openIn,
} from './support/school-invoices';

const PAY = 'POST /api/billing/invoices/i1/payments';

beforeEach(() => {
  useFakeClock(NOW);
  visit('/manage/finance');
});
afterEach(backToFrench);

describe('a payment', () => {
  const RECORD = 'Encaisser un paiement pour Lina, Facture 2027-000001';
  const lina = (rest: object = {}) => partPaid('i1', { studentName: 'Lina', ...rest });
  const paid = (payment: object, rest: object = {}) =>
    lina({
      paidAmount: 150,
      balance: 0,
      status: 'PAID',
      payments: [paymentOf('p1', 50), payment],
      ...rest,
    });

  const openPayment = async (routes: Routes = {}) => {
    const screen = await openIn('fr', {
      [LIST]: () => listOf(lina()),
      [READ]: () => json(200, lina()),
      ...routes,
    });
    await screen.press(RECORD);
    return screen;
  };

  it('starts with what is left to pay now, whatever the list said', async () => {
    const { bodies, route } = listening(() => json(201, paid(paymentOf('p2', 60.5))));
    const screen = await openPayment({
      [READ]: () => json(200, lina({ balance: 60.5 })),
      [PAY]: route,
    });

    expect(screen.field('Montant').props.value).toBe('60,500');
    await pressTwice(screen, 'Encaisser');

    expect(bodies()).toEqual([{ amount: 60.5, method: 'cash' }]);
  });

  it('is said in Arabic, with what is left to pay and the cash that no cash desk counts', async () => {
    const after = partPaid('i1', {
      paidAmount: 80.5,
      balance: 69.5,
      payments: [paymentOf('p1', 50), paymentOf('p2', 30.5, { isInTill: false })],
    });
    const { bodies, route } = listening(() => json(201, after));
    const screen = await openIn('ar', { [PAY]: route });

    await screen.press(`تسجيل دفعة لـلينا بن علي، الفاتورة ${NUMBER_IN_ARABIC}`);
    await screen.type('المبلغ', '٣٠٫٥');
    await screen.press('تسجيل');

    expect(bodies()).toEqual([{ amount: 30.5, method: 'cash' }]);
    expectArabic(
      screen,
      'سُجّلت الدفعة',
      `استُلم ${inArabic(30.5)} عن الفاتورة ${NUMBER_IN_ARABIC}.`,
    );
    expectArabic(screen, `بقي ${inArabic(69.5)} للدفع.`, 'لا يوجد صندوق مفتوح');
    await screen.pressInDialog('إغلاق');
    expect(screen.shows('سُجّلت الدفعة')).toBe(false);
  });

  it('is refused above what is left to pay', async () => {
    const screen = await openPayment();

    await screen.type('Montant', '100,001');
    await screen.press('Encaisser');

    expect(screen.shows(`Il reste ${inFrench(100)} à payer : écrivez ce montant ou moins.`)).toBe(
      true,
    );
  });

  it('by cheque has its number, and the day it was paid', async () => {
    const { bodies, route } = listening(() => json(201, paid(paymentOf('p2', 100))));
    const screen = await openPayment({ [PAY]: route });

    await screen.press('Moyen de paiement. Espèces');
    await screen.press('Chèque', 'radio');
    await screen.type('Payé le', '2027-01-16');
    await screen.press('Encaisser');
    expect(screen.shows('Indiquez le numéro du chèque.')).toBe(true);
    expect(screen.shows('La date du paiement ne peut pas être dans le futur.')).toBe(true);

    await screen.type('Payé le', '2027-02-31');
    await screen.press('Encaisser');
    expect(screen.shows("Ce jour n'existe pas.")).toBe(true);

    await screen.type('Payé le', '2027-01-13');
    await screen.type('Numéro du chèque', ' 0001234 ');
    await screen.press('Encaisser');

    expect(bodies()).toEqual([
      { amount: 100, method: 'cheque', reference: '0001234', paidOn: '2027-01-13' },
    ]);
    expect(screen.shows('La facture est entièrement payée.')).toBe(true);
  });

  it('is the one the API names, when a colleague recorded the same at the same moment', async () => {
    const payments = [paymentOf('theirs', 100), paymentOf('mine', 100, { isInTill: false })];
    const screen = await openPayment({
      [PAY]: () => json(201, lina({ balance: 0, payments, recordedPaymentId: 'mine' })),
    });

    await screen.press('Encaisser');

    expect(screen.shows("Aucune caisse n'est ouverte")).toBe(true);
  });

  it('is recorded once when its answer was lost, however often it is sent', async () => {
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

  it('is not said to be missing when a colleague has just recorded the same one', async () => {
    const screen = await openPayment({
      [PAY]: () => json(409, { code: 'DUPLICATE_PAYMENT', message: 'Déjà enregistré.' }),
    });

    await screen.press('Encaisser');

    expect(screen.shows("Ce paiement vient d'être enregistré.")).toBe(true);
    expect(screen.shows("Le paiement n'est pas enregistré.")).toBe(false);
  });

  it('says what a colleague left to pay in the meantime', async () => {
    let now = lina();
    const screen = await openPayment({
      [READ]: () => json(200, now),
      [PAY]: () => {
        now = lina({ balance: 20 });
        return json(400, { code: 'PAYMENT_EXCEEDS_BALANCE', message: 'Trop.', balance: 20 });
      },
    });

    await screen.press('Encaisser');

    expect(screen.shows(`Il reste ${inFrench(20)} à payer : écrivez ce montant ou moins.`)).toBe(
      true,
    );
    expect(screen.field('Montant').props.editable).not.toBe(false);
  });

  it('says why it was refused, in the language of the reader', async () => {
    const screen = await openIn('ar', {
      [PAY]: () => json(409, { code: 'INVOICE_ALREADY_PAID', message: 'Déjà réglée.' }),
    });

    await screen.press(`تسجيل دفعة لـلينا بن علي، الفاتورة ${NUMBER_IN_ARABIC}`);
    await screen.press('تسجيل');

    expectArabic(screen, 'لم تُسجَّل الدفعة. هذه الفاتورة مدفوعة بالفعل.');
  });
});

describe('coming from the unpaid instalments', () => {
  const comeToPay = (routes: Routes = {}) => {
    visit('/manage/finance', { receive: 'i1' });
    return openIn('fr', routes);
  };

  it('opens on the payment', async () => {
    const screen = await comeToPay();

    expect(screen.field('Montant').props.value).toBe('100,000');
  });

  it('shows the list alone when the invoice was settled in the meantime', async () => {
    const settled = partPaid('i1', { balance: 0, status: 'PAID' });
    const screen = await comeToPay({ [READ]: () => json(200, settled) });

    expect(screen.shows('Moyen de paiement')).toBe(false);
  });

  it('says that the invoice could not be read', async () => {
    const screen = await comeToPay({ [READ]: () => json(400, {}) });

    expect(screen.shows('Impossible de charger les factures.')).toBe(true);
  });
});
