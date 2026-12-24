/** The invoices of the school on the phone: which are left to pay, and what comes in. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { formatMoney } from '@ecole-saas/shared';

import ManageFinanceScreen from '@/app/(app)/manage/finance';
import { json, networkDown, type ApiCall } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { pressTwice } from '@/lib/test-utils/press-twice';
import { useFakeClock, type Screen } from '@/lib/test-utils/render';
import {
  DIRECTION,
  RETRY_IN_ARABIC,
  backToFrench,
  listOf,
  openFor,
  outOfReach,
  pageOf,
  withNothing,
  type Routes,
} from './support/in-language';
import { NUMBER_IN_ARABIC, invoiceOf, partPaid, paymentOf } from './support/invoices';

const LIST = 'GET /api/billing/invoices';
const STATS = 'GET /api/billing/stats';
const CREATE = 'POST /api/billing/invoices';
const READ = 'GET /api/billing/invoices/i1';
const PAY = 'POST /api/billing/invoices/i1/payments';

/** 23:30 UTC on 14 January: it is already the 15th at the school. */
const NOW = Date.UTC(2027, 0, 14, 23, 30);

/** An amount as it is written in French, with its narrow spaces. */
const inFrench = (amount: number) => formatMoney(amount, 'TND', 'fr');
const inArabic = (amount: number) => formatMoney(amount, 'TND', 'ar');

const ROUTES: Routes = {
  [STATS]: () =>
    json(200, { totalBilled: 450.5, totalPaid: 150, totalPending: 200.5, totalOverdue: 100 }),
  [LIST]: () => listOf(partPaid('i1', { isOverdue: true }), invoiceOf('i2')),
  [READ]: () => json(200, partPaid('i1', { isOverdue: true })),
  'GET /api/students/directory': () => listOf(),
};

const openIn = (language: string, routes: Routes = {}) =>
  openFor({ language, user: DIRECTION }, <ManageFinanceScreen />, { ...ROUTES, ...routes });

/** A route that keeps the calls it receives. */
function listening(answer: (nth: number) => Response | Promise<Response>) {
  const calls: ApiCall[] = [];
  const route = (call: ApiCall) => {
    calls.push(call);
    return answer(calls.length);
  };
  return { calls, bodies: () => calls.map(({ body }) => body), route };
}

function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

beforeEach(() => useFakeClock(NOW));
afterEach(backToFrench);

describe('the list', () => {
  it('says for whom each invoice is and what is left to pay, in Arabic', async () => {
    const screen = await openIn('ar');

    expectArabic(
      screen,
      'لينا بن علي',
      `معلوم جانفي، السنة الأولى أ، الفاتورة ${NUMBER_IN_ARABIC}`,
    );
    expectArabic(screen, 'المتبقي: ‏100,000', 'دُفع ‏50,000', 'مدفوعة جزئيًا', 'متأخرة');
    expectArabic(screen, 'المتبقي: ‏150,000', 'في انتظار الدفع', 'فاتورتان');
    expectArabic(screen, '450,500', '200,500');
  });

  it('starts with what is left to pay, and gives the next ones on demand', async () => {
    const { calls, route } = listening((nth) =>
      nth === 1 ? pageOf(partPaid('i1')) : listOf(invoiceOf('i2', { title: 'Cantine' })),
    );
    const many = (call: ApiCall) => {
      const answer = route(call);
      return Promise.resolve(answer)
        .then((page) => page.json())
        .then((page: object) => json(200, { ...page, total: 40 }));
    };
    const screen = await openIn('fr', { [LIST]: many });
    expect(calls.map(({ query }) => query)).toEqual([
      { page: '1', pageSize: '25', status: 'UNPAID' },
    ]);

    await screen.press('Afficher la suite');

    expect(calls[1]?.query).toEqual({ page: '2', pageSize: '25', status: 'UNPAID' });
    expect(screen.shows('Cantine')).toBe(true);
  });

  it.each([
    ['En retard', { status: 'OVERDUE' }, "Aucune facture n'est en retard."],
    ['Payées', { status: 'PAID' }, "Aucune facture n'est encore payée."],
    ['Toutes', {}, 'Créez-en une avec « Nouvelle facture ».'],
  ])('is narrowed by « %s »', async (tab, narrowed, whenEmpty) => {
    const { calls, route } = listening((nth) => (nth === 1 ? listOf(invoiceOf('i2')) : listOf()));
    const screen = await openIn('fr', { [LIST]: route });

    await screen.press(tab, 'tab');

    expect(calls[1]?.query).toEqual({ page: '1', pageSize: '25', ...narrowed });
    expect(screen.shows(whenEmpty)).toBe(true);
  });

  it('is searched by the name of the pupil or the number of the invoice', async () => {
    const { calls, route } = listening(() => listOf(invoiceOf('i2')));
    const screen = await openIn('fr', { [LIST]: route });

    await screen.type("Nom de l'élève ou numéro de facture", '2027-000002');
    await screen.wait(400);

    expect(calls[1]?.query).toMatchObject({ search: '2027-000002', status: 'UNPAID', page: '1' });
  });

  it('says that there is nothing to collect', async () => {
    expectArabic(await openIn('ar', withNothing(ROUTES)), 'لا توجد فاتورة في انتظار الدفع.');
  });

  it('says that nothing loaded, and reads everything again at once', async () => {
    const stats = listening((nth) => (nth === 1 ? json(400, {}) : json(200, { totalBilled: 7 })));
    const screen = await openIn('ar', { ...outOfReach(ROUTES), [STATS]: stats.route });

    expectArabic(screen, 'تعذّر تحميل الفواتير.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);

    await screen.press(RETRY_IN_ARABIC);
    expect(stats.calls).toHaveLength(2);
  });

  it('says that the totals did not load, rather than nothing', async () => {
    const stats = listening((nth) =>
      nth === 1 ? json(400, {}) : json(200, { totalBilled: 450.5, totalPaid: 150 }),
    );
    const screen = await openIn('fr', { [STATS]: stats.route });

    expect(screen.shows('Impossible de charger les totaux.')).toBe(true);
    expect(screen.shows('Reste à payer : 100,000')).toBe(true);

    await screen.press('Réessayer');
    expect(screen.shows('450,500')).toBe(true);
  });
});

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
    await screen.press('Chèque');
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

describe('a new invoice', () => {
  it('names what is missing in Arabic, and says why one was refused', async () => {
    const screen = await openIn('ar', {
      [CREATE]: () => json(409, { code: 'ANY', message: 'سبب الرفض.' }),
    });

    await screen.press('فاتورة جديدة');
    await screen.type('الكمية', '');
    await screen.press('إنشاء');
    expectArabic(screen, 'أدخل العنوان', 'أدخل البيان', 'أدخل مبلغًا أكبر من 0، مثلًا 120,500.');
    expectArabic(screen, 'اكتب عددًا صحيحًا من 1 إلى 9999.');

    await screen.type('العنوان', 'معلوم فيفري');
    await screen.type('بيان السطر', 'الدراسة');
    await screen.type('الكمية', '٣');
    await screen.type('السعر الفردي', '120,5');
    expectArabic(screen, 'المجموع: ‏361,500');
    await screen.press('إنشاء');
    expectArabic(screen, 'لم تُنشأ الفاتورة. سبب الرفض.');
  });

  it('is due in thirty days at the school, sent once, and named by its number', async () => {
    const { bodies, route } = listening(() => json(201, invoiceOf('i3')));
    jest.setSystemTime(Date.UTC(2027, 0, 14, 22, 58));
    const screen = await openIn('fr', { [CREATE]: route });

    // Midnight goes by at the school, not in Greenwich, before the form is opened.
    await screen.wait(5 * 60_000);
    await screen.press('Nouvelle facture');
    expect(screen.field('Échéance').props.value).toBe('2027-02-14');
    await screen.type('Titre', 'Cantine');
    await screen.type('Libellé de la ligne', 'Repas');
    await screen.type('Quantité', '٣');
    await screen.type('Prix unitaire', '12,5');
    await pressTwice(screen, 'Créer');

    expect(bodies()).toEqual([
      {
        title: 'Cantine',
        dueDate: '2027-02-14',
        items: [{ label: 'Repas', quantity: 3, unitPrice: 12.5 }],
      },
    ]);
    expect(screen.shows('Facture 2027-000003 créée.')).toBe(true);
  });

  it.each([
    ['Échéance', '2027-02-31', "Ce jour n'existe pas."],
    ['Échéance', '15/02', 'Écrivez la date ainsi : 2026-10-15'],
    ['Quantité', '0', 'Écrivez un nombre entier, de 1 à 9999.'],
    ['Quantité', '1,5', 'Écrivez un nombre entier, de 1 à 9999.'],
    ['Prix unitaire', '12,3456', 'Tapez un montant supérieur à 0, par exemple 120,500.'],
  ])('is not sent with « %s » %s', async (field, typed, said) => {
    const { calls, route } = listening(() => json(201, invoiceOf('i3')));
    const screen = await openIn('fr', { [CREATE]: route });

    await screen.press('Nouvelle facture');
    await screen.type('Titre', 'Cantine');
    await screen.type('Libellé de la ligne', 'Repas');
    await screen.type('Prix unitaire', '12,5');
    await screen.type(field, typed);
    await screen.press('Créer');

    expect(screen.shows(said)).toBe(true);
    expect(calls).toHaveLength(0);
  });

  it('keeps what was typed when nobody knows whether it was created', async () => {
    const screen = await openIn('fr', { [CREATE]: networkDown });

    await screen.press('Nouvelle facture');
    await screen.type('Titre', 'Cantine');
    await screen.type('Libellé de la ligne', 'Repas');
    await screen.type('Prix unitaire', '12,5');
    await screen.press('Créer');

    expect(screen.shows('Nous ne savons pas si la facture est créée.')).toBe(true);
    expect(screen.field('Titre').props.value).toBe('Cantine');
  });
});
