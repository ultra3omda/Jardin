/** The invoices of the school on the phone: which are left to pay, and a new one. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));

import { json, networkDown, type ApiCall } from '@/lib/test-utils/fake-api';
import { pressTwice } from '@/lib/test-utils/press-twice';
import { useFakeClock } from '@/lib/test-utils/render';
import {
  RETRY_IN_ARABIC,
  backToFrench,
  listOf,
  outOfReach,
  pageOf,
  withNothing,
} from './support/in-language';
import { NUMBER_IN_ARABIC, invoiceOf, partPaid } from './support/invoices';
import {
  LIST,
  NOW,
  ROUTES,
  STATS,
  expectArabic,
  listening,
  openIn,
} from './support/school-invoices';

const CREATE = 'POST /api/billing/invoices';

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
    ['Prix unitaire', '0', 'Tapez un montant supérieur à 0, par exemple 120,500.'],
    ['Prix unitaire', '12,3456', 'Un montant a trois décimales au plus.'],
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
