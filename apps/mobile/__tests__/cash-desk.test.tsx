/** The cash desk of the school: opened in the morning, filled in the day, counted in the evening. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ManageCaisseScreen from '@/app/(app)/manage/caisse';
import { formatAmount } from '@/lib/school/money';
import { empty, json, networkDown } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { pressTwice } from '@/lib/test-utils/press-twice';
import type { Screen } from '@/lib/test-utils/render';
import { TEACHER } from '@/lib/test-utils/sessions';
import {
  DIRECTION,
  RETRY_IN_ARABIC,
  backToFrench,
  openFor,
  outOfReach,
  type Routes,
} from './support/in-language';

const movement = (id: string, rest: object) => ({
  id,
  kind: 'INCOME',
  amount: 30.25,
  label: 'لينا بن علي، فاتورة 2027-000012',
  createdAt: '2027-01-15T08:05:00.000Z',
  createdByName: 'سامي الطرابلسي',
  paymentId: null,
  expenseId: null,
  ...rest,
});

const DESK = {
  id: 'cash-1',
  status: 'OPEN',
  openedAt: '2027-01-15T07:30:00.000Z',
  openedByName: 'آمال بن صالح',
  openingFloat: 100.5,
  notes: null,
  totalIncome: 30.25,
  totalExpense: 7.5,
  liveExpected: 123.25,
  movements: [
    movement('m2', { kind: 'EXPENSE', amount: 7.5, label: 'طباشير', createdByName: null }),
    movement('m1', {}),
  ],
};

const closure = (countedAmount: number) => ({
  id: 'cash-1',
  status: 'CLOSED',
  expectedAmount: 123.25,
  countedAmount,
  variance: Math.round((countedAmount - 123.25) * 1000) / 1000,
});

const REFUSED = () => json(409, { code: 'ANY', message: 'سبب الرفض.' });
const CURRENT = 'GET /api/cash-register/current';
const OPEN = 'POST /api/cash-register/open';
const ADD = 'POST /api/cash-register/cash-1/movements';
const CLOSE = 'POST /api/cash-register/cash-1/close';

const ROUTES: Routes = { [CURRENT]: () => json(200, DESK) };
/** What NestJS answers for `null`: nothing at all. */
const NO_DESK: Routes = { [CURRENT]: () => empty(200) };

const openIn = (language: string, routes: Routes = {}, user = DIRECTION) =>
  openFor({ language, user }, <ManageCaisseScreen />, { ...ROUTES, ...routes });

/** A route that keeps what it is sent. */
function listening(answer: () => Response | Promise<Response>) {
  const sent: unknown[] = [];
  const route = ({ body }: { body: unknown }) => {
    sent.push(body);
    return answer();
  };
  return { sent, route };
}

function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

afterEach(backToFrench);

describe('the cash desk in Arabic', () => {
  it('says who opened it, what it holds and who recorded each movement', async () => {
    const screen = await openIn('ar');

    expectArabic(screen, 'الصندوق مفتوح', 'من طرف آمال بن صالح', 'على الساعة 08:30');
    expectArabic(screen, '100,500', '30,250', '7,500', '123,250');
    expectArabic(screen, 'لينا بن علي، فاتورة 2027-000012', 'على الساعة 09:05', 'سامي الطرابلسي');
  });

  it('writes the sign of a movement where Arabic writes it', async () => {
    const texts = (await openIn('ar')).texts();

    expect(texts).toContain(formatAmount(-30.25).replace('-', '+'));
    expect(texts).toContain(formatAmount(-7.5));
  });

  it('says that none is open', async () => {
    expectArabic(await openIn('ar', NO_DESK), 'لا يوجد صندوق مفتوح');
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openIn('ar', outOfReach(ROUTES));

    expectArabic(screen, 'تعذّر تحميل الصندوق.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });

  it('is for the direction and the staff only', async () => {
    expectArabic(await openIn('ar', {}, TEACHER), 'الصندوق مخصّص للإدارة والموظفين.');
  });
});

describe('opening', () => {
  it('starts with what the cash desk holds in the morning', async () => {
    const { sent, route } = listening(() => json(201, DESK));
    const screen = await openIn('ar', { ...NO_DESK, [OPEN]: route });

    await screen.press('فتح الصندوق');
    expectArabic(screen, 'أدخل مبلغًا، مثلًا 120,500.');

    await screen.type('رصيد الافتتاح (د.ت)', '100,5');
    await pressTwice(screen, 'فتح الصندوق');
    expect(sent).toEqual([{ openingFloat: 100.5 }]);
  });

  it('says that nobody knows whether it is open when the connection is lost', async () => {
    const screen = await openIn('fr', { ...NO_DESK, [OPEN]: networkDown });

    await screen.type("Fonds d'ouverture (TND)", '100');
    await screen.press('Ouvrir la caisse');

    expect(screen.shows('Nous ne savons pas si la caisse est ouverte.')).toBe(true);
  });
});

describe('a movement', () => {
  it('has an amount and a label, and is sent once', async () => {
    const { sent, route } = listening(() => json(201, DESK.movements[0]));
    const screen = await openIn('fr', { [ADD]: route });

    await screen.press('Ajouter le mouvement');
    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Tapez un montant supérieur à 0, par exemple 120,500.',
        'Libellé requis',
      ]),
    );

    await screen.press('Décaissement', 'tab');
    await screen.type('Montant (TND)', '7,25');
    await screen.type('Libellé', 'Craies');
    await pressTwice(screen, 'Ajouter le mouvement');

    expect(sent).toEqual([{ kind: 'EXPENSE', amount: 7.25, label: 'Craies' }]);
    expect(screen.shows('Mouvement ajouté.')).toBe(true);
    expect(screen.field('Libellé').props.value).toBe('');
  });

  it('keeps what was typed when the connection is lost, and says to look before trying again', async () => {
    const screen = await openIn('fr', { [ADD]: networkDown });

    await screen.type('Montant (TND)', '7,25');
    await screen.type('Libellé', 'Craies');
    await screen.press('Ajouter le mouvement');

    expect(screen.shows('Nous ne savons pas si le mouvement est ajouté.')).toBe(true);
    expect(screen.field('Libellé').props.value).toBe('Craies');
  });

  it('says why it was refused, in the language of the reader', async () => {
    const screen = await openIn('ar', {
      [ADD]: () =>
        json(409, { code: 'CASH_SESSION_CLOSED', message: 'Cette caisse est clôturée.' }),
    });

    await screen.type('المبلغ (د.ت)', '7');
    await screen.type('البيان', 'طباشير');
    await screen.press('إضافة الحركة');

    expectArabic(screen, 'لم تُضَف الحركة.', 'هذا الصندوق مغلق بالفعل.');
  });
});

describe('closing', () => {
  it('asks for nothing more when the count is right', async () => {
    const { sent, route } = listening(() => json(201, closure(123.25)));
    const screen = await openIn('ar', { [CLOSE]: route });

    await screen.press('إغلاق الصندوق');
    expectArabic(screen, 'أدخل مبلغًا، مثلًا 120,500.');

    await screen.type('المبلغ المعدود (د.ت)', '123,25');
    expectArabic(screen, 'الحساب مضبوط');
    await pressTwice(screen, 'إغلاق الصندوق');

    expect(sent).toEqual([{ countedAmount: 123.25 }]);
    expectArabic(screen, 'الحساب مضبوط', 'المتوقّع:');
  });

  it.each([
    ['120', 'Manquant : 3,250'],
    ['125,25', 'Excédent : 2,000'],
  ])('says the difference while %s is typed, and wants its reason', async (typed, difference) => {
    const { sent, route } = listening(() => json(201, closure(Number(typed.replace(',', '.')))));
    const screen = await openIn('fr', { [CLOSE]: route });

    await screen.type('Montant compté (TND)', typed);
    expect(screen.shows(difference)).toBe(true);
    await screen.press('Clôturer la caisse');
    expect(sent).toEqual([]);
    expect(screen.shows("Dites pourquoi le montant compté n'est pas celui attendu.")).toBe(true);

    await screen.type('Note', '  Monnaie rendue deux fois ');
    await screen.press('Clôturer la caisse');

    const countedAmount = Number(typed.replace(',', '.'));
    expect(sent).toEqual([{ countedAmount, notes: 'Monnaie rendue deux fois' }]);
    expect(screen.shows(difference)).toBe(true);
  });

  it('says what changed when money came in during the count', async () => {
    let current: object = DESK;
    const screen = await openIn('fr', {
      [CURRENT]: () => json(200, current),
      [CLOSE]: () => {
        current = { ...DESK, liveExpected: 143.25, totalIncome: 50.25 };
        return json(400, {
          code: 'VARIANCE_NOTE_REQUIRED',
          message: 'Le montant compté diffère du solde attendu.',
          expected: 143.25,
          variance: -20,
        });
      },
    });

    await screen.type('Montant compté (TND)', '123,25');
    await screen.press('Clôturer la caisse');

    const said = "Un mouvement vient d'être ajouté : le solde attendu est maintenant de 143,250";
    expect(screen.shows(said)).toBe(true);
    expect(screen.shows('Manquant : 20,000')).toBe(true);
  });

  it('says why it could not be closed', async () => {
    const screen = await openIn('ar', { [CLOSE]: REFUSED });

    await screen.type('المبلغ المعدود (د.ت)', '123,25');
    await screen.press('إغلاق الصندوق');

    expectArabic(screen, 'لم يُغلق الصندوق.', 'سبب الرفض.');
  });

  it('lets the cash desk be opened again, without the result of the day before', async () => {
    let current: object | null = DESK;
    const screen = await openIn('ar', {
      [CURRENT]: () => (current ? json(200, current) : empty(200)),
      [CLOSE]: () => {
        current = null;
        return json(201, closure(123.25));
      },
      [OPEN]: () => {
        current = { ...DESK, id: 'cash-2', movements: [] };
        return json(201, current);
      },
    });

    await screen.type('المبلغ المعدود (د.ت)', '123,25');
    await screen.press('إغلاق الصندوق');
    expectArabic(screen, 'الحساب مضبوط', 'لا يوجد صندوق مفتوح');

    await screen.type('رصيد الافتتاح (د.ت)', '100,5');
    await screen.press('فتح الصندوق');
    expectArabic(screen, 'الصندوق مفتوح', 'لم تُسجَّل أي حركة بعد.');
    expect(screen.shows('الحساب مضبوط')).toBe(false);
  });
});
