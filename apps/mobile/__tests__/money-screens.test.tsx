/** The invoices and the unpaid instalments of the school. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { ReactElement } from 'react';

import ManageFinanceScreen from '@/app/(app)/manage/finance';
import ManageUnpaidScreen from '@/app/(app)/manage/unpaid';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';
import { TEACHER } from '@/lib/test-utils/sessions';
import {
  DIRECTION,
  RETRY_IN_ARABIC,
  backToFrench,
  listOf,
  openFor,
  outOfReach,
  withNothing,
  type Routes,
} from './support/in-language';

const invoice = (id: string, title: string, rest: object = {}) => ({
  id,
  title,
  amount: 150,
  currency: 'TND',
  status: 'PENDING',
  dueDate: '2027-01-15T00:00:00.000Z',
  createdAt: '',
  updatedAt: '',
  ...rest,
});

const instalment = (id: string, studentName: string, overdue: boolean) => ({
  installmentId: id,
  studentId: id,
  studentName,
  feeName: 'الدراسة',
  label: 'القسط الثاني',
  dueDate: '2027-01-15T00:00:00.000Z',
  amount: 80.5,
  overdue,
});

const REFUSED = () => json(409, { code: 'ANY', message: 'سبب الرفض.' });

const ROUTES: Routes = {
  'GET /api/billing/stats': () =>
    json(200, { totalBilled: 450, totalPaid: 150, totalPending: 200, totalOverdue: 100 }),
  'GET /api/billing/invoices': () =>
    listOf(invoice('i1', 'معلوم جانفي'), invoice('i2', 'معلوم ديسمبر', { status: 'PAID' })),
  'GET /api/students/directory': () => listOf(),
  'GET /api/billing/unpaid': () =>
    json(200, [instalment('u1', 'لينا', true), instalment('u2', 'آدم', false)]),
};

const openIn = (language: string, page: ReactElement, routes: Routes = {}, user = DIRECTION) =>
  openFor({ language, user }, page, { ...ROUTES, ...routes });

function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

afterEach(backToFrench);

describe.each([
  ['invoices', <ManageFinanceScreen key="finance" />, 'لا توجد فواتير', 'تعذّر تحميل الفواتير.'],
  [
    'unpaid instalments',
    <ManageUnpaidScreen key="unpaid" />,
    'لا توجد مبالغ غير مدفوعة',
    'تعذّر تحميل المبالغ غير المدفوعة.',
  ],
])('the page of the %s in Arabic', (_name, page, whenEmpty, whenFailed) => {
  it('is written in Arabic', async () => {
    expectArabic(await openIn('ar', page));
  });

  it('says that there is nothing yet', async () => {
    const screen = await openIn('ar', page, withNothing(ROUTES));

    expectArabic(screen, whenEmpty);
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openIn('ar', page, outOfReach(ROUTES));

    expectArabic(screen, whenFailed);
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });
});

/** A route that keeps what it is sent. */
function listening(answer: () => Response) {
  const sent: unknown[] = [];
  const route = ({ body }: { body: unknown }) => {
    sent.push(body);
    return answer();
  };
  return { sent, route };
}

describe('the invoices', () => {
  it('name what is missing in Arabic, and say why one was refused', async () => {
    const screen = await openIn('ar', <ManageFinanceScreen />, {
      'POST /api/billing/invoices': REFUSED,
    });

    await screen.press('فاتورة جديدة');
    await screen.press('إنشاء');
    expectArabic(screen, 'أدخل العنوان', 'أدخل البيان', 'أدخل مبلغًا أكبر من 0، مثلًا 120,500.');

    await screen.type('العنوان', 'معلوم فيفري');
    await screen.type('بيان السطر', 'الدراسة');
    await screen.type('السعر الفردي', '120');
    await screen.press('إنشاء');
    expectArabic(screen, 'سبب الرفض.');
  });

  it('take a price with the comma of a French keyboard', async () => {
    const { sent, route } = listening(() => json(201, invoice('i3', 'Cantine')));
    const screen = await openIn('fr', <ManageFinanceScreen />, {
      'POST /api/billing/invoices': route,
    });

    await screen.press('Nouvelle facture');
    await screen.type('Titre', 'Cantine');
    await screen.type('Libellé de la ligne', 'Repas');
    await screen.type('Quantité', '3');
    await screen.type('Prix unitaire', '12,5');
    await screen.type('Échéance', '2027-02-15');
    await screen.press('Créer');

    expect(sent).toEqual([
      {
        title: 'Cantine',
        dueDate: '2027-02-15',
        items: [{ label: 'Repas', quantity: 3, unitPrice: 12.5 }],
      },
    ]);
  });

  it('are paid with the amount and the means that were chosen', async () => {
    const { sent, route } = listening(() => json(201, invoice('i1', 'معلوم جانفي')));
    const screen = await openIn('ar', <ManageFinanceScreen />, {
      'POST /api/billing/invoices/i1/payments': route,
    });

    await screen.press('تسجيل دفعة لـمعلوم جانفي');
    expectArabic(screen, 'معلوم جانفي');
    await screen.type('المبلغ', '٨٠٫٥');
    await screen.press('وسيلة الدفع. نقدًا');
    await screen.press('شيك');
    await screen.press('تسجيل');

    expect(sent).toEqual([{ amount: 80.5, method: 'cheque' }]);
  });
});

describe('the unpaid instalments', () => {
  const boxes = (screen: Screen) =>
    screen.allByRole('checkbox').map(({ props }) => ({
      name: props.accessibilityLabel as string,
      isTicked: (props.accessibilityState as { checked: boolean }).checked,
    }));

  it('are reminded of together, and the reminders are counted', async () => {
    const { sent, route } = listening(() => json(200, { sent: 2 }));
    const screen = await openIn('ar', <ManageUnpaidScreen />, {
      'POST /api/billing/unpaid/remind': route,
    });
    const [late, soon] = boxes(screen);
    expect([late?.isTicked, soon?.isTicked]).toEqual([false, false]);
    expect(late?.name).toMatch(/^لينا، الدراسة، القسط الثاني، .*، متأخر$/);
    expect(soon?.name).not.toContain('متأخر');

    await screen.press(late!.name, 'checkbox');
    expect(boxes(screen).map(({ isTicked }) => isTicked)).toEqual([true, false]);
    expect(screen.allByRole('button', 'إرسال تذكير واحد')).toHaveLength(1);
    await screen.press(soon!.name, 'checkbox');
    await screen.press('إرسال تذكيرين');

    expect(sent).toEqual([{ installmentIds: ['u1', 'u2'] }]);
    expectArabic(screen, 'أُرسل تذكيران');
  });

  it('say why no reminder was sent', async () => {
    const screen = await openIn('ar', <ManageUnpaidScreen />, {
      'POST /api/billing/unpaid/remind': REFUSED,
    });

    await screen.press(boxes(screen)[0]!.name, 'checkbox');
    await screen.press('إرسال تذكير واحد');

    expectArabic(screen, 'سبب الرفض.');
  });

  it('are for the direction only', async () => {
    const screen = await openIn('ar', <ManageUnpaidScreen />, {}, TEACHER);

    expectArabic(screen, 'الإدارة وحدها يمكنها عرض المبالغ غير المدفوعة.');
  });
});
