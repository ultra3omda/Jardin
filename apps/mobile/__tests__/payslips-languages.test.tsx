/** The payslips, made by the direction and read by each employee, in another language. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import StaffFileScreen from '@/app/(app)/manage/hr';
import MyFileScreen from '@/app/(app)/manage/my-file';
import type { Payslip } from '@/lib/api/hr';
import { formatDay } from '@/lib/api/school-day';
import { formatAmount } from '@/lib/school/money';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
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
import { payslipOf } from './support/staff-file';
import {
  LEILA,
  SAMI_WHO_LEFT,
  STAFF_IN_ARABIC,
  expectArabic,
  refusedInArabic,
  writtenOn,
} from './support/staff-file-in-arabic';
import { itIs } from './support/today';

const ONE = '/api/hr/payslips/payslip-1';

const DRAFT = payslipOf({
  ...LEILA,
  components: [
    { id: 'line-1', label: 'منحة', kind: 'EARNING', amount: '100' },
    { id: 'line-2', label: 'تسبقة', kind: 'DEDUCTION', amount: '50.125' },
  ],
  grossSalary: '1550.5',
  totalDeductions: '50.125',
  netSalary: '1500.375',
});
const TOO_LOW = { ...DRAFT, totalDeductions: '2000', netSalary: '-449.5' };
const ISSUED: Payslip = { ...DRAFT, status: 'ISSUED', issuedAt: '2026-12-01T09:00:00.000Z' };

const cancelledOn = (cancelledAt: string, issuedAt: string | null) => ({
  ...payslipOf({ issuedAt }),
  cancelledAt,
  reason: 'منحة منسيّة',
});
const CANCELLED: Payslip = {
  ...ISSUED,
  status: 'CANCELLED',
  cancelledVersions: [
    cancelledOn('2026-12-02T09:00:00.000Z', null),
    cancelledOn('2026-12-10T09:00:00.000Z', '2026-12-03T09:00:00.000Z'),
    cancelledOn('2026-12-23T09:00:00.000Z', '2026-12-11T09:00:00.000Z'),
  ],
};

/** A school with this payslip, and nothing else. */
const withPayslip = (payslip: Payslip): Routes => ({
  ...STAFF_IN_ARABIC,
  'GET /api/hr/payslips': () => listOf(payslip),
  [`GET ${ONE}`]: () => json(200, payslip),
});

function openPayslips(language: string, payslip = DRAFT, routes: Routes = {}) {
  visit('/manage/hr', { tab: 'payslips' });
  const all = { ...withPayslip(payslip), ...routes };
  return openFor({ language, user: DIRECTION }, <StaffFileScreen />, all);
}

async function openTheFirst(payslip: Payslip, routes: Routes = {}) {
  const screen = await openPayslips('ar', payslip, routes);
  await screen.press('فتح: ليلى منصور، نوفمبر 2026');
  return screen;
}

beforeEach(() => itIs('2026-12-23T09:00:00Z'));
afterEach(backToFrench);

describe('the payslips of the staff in Arabic', () => {
  it('say whose, of which month and how much', async () => {
    const other = payslipOf({ ...SAMI_WHO_LEFT, id: 'payslip-2', status: 'ISSUED' });
    const screen = await openPayslips('ar', DRAFT, {
      'GET /api/hr/payslips': () => listOf(DRAFT, other),
    });

    expectArabic(
      screen,
      'بطاقات الخلاص',
      'بطاقتا خلاص',
      'نوفمبر 2026',
      `الأجر الخام: ${formatAmount(1550.5)}`,
      `الصافي للدفع: ${formatAmount(1500.375)}`,
      'مسودة',
      'سامي الغربي (حساب معطّل)',
      'صادرة',
    );
  });

  it('say that there is none yet', async () => {
    const screen = await openPayslips('ar', DRAFT, withNothing(withPayslip(DRAFT)));

    expectArabic(screen, 'لا توجد بطاقات خلاص', 'أعدّ الأولى انطلاقًا من عقد أحد الموظفين.');
  });

  it('say that they did not load, and offer to try again', async () => {
    const screen = await openPayslips('ar', DRAFT, outOfReach(withPayslip(DRAFT)));

    expectArabic(screen, 'تعذّر تحميل بطاقات الخلاص.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });

  it('are made from a month and a person, and say why they are not', async () => {
    const screen = await openPayslips('ar', DRAFT, { 'POST /api/hr/payslips': refusedInArabic });
    await screen.press('إعداد بطاقة خلاص');
    expectArabic(screen, 'تنطلق البطاقة من الأجر الأساسي');

    await screen.type('الشهر', '2026-13');
    await screen.press('إعداد');
    expectArabic(screen, 'أدخل الشهر، مثال: \u20682026-12\u2069.', 'اختر موظفًا.');

    await screen.type('الشهر', '٢٠٢٧-٠١');
    expectArabic(screen, 'لم يبدأ هذا الشهر بعد.');

    await screen.type('الشهر', '٢٠٢٦-١٢');
    await screen.press('الموظف. اختر…');
    await screen.press('سامي الغربي (حساب معطّل)', 'radio');
    await screen.press('إعداد');
    expectArabic(screen, 'سبب الرفض.');
  });
});

describe('a draft in Arabic', () => {
  it('says what the net is made of, with the sign where Arabic writes it', async () => {
    const screen = await openTheFirst(DRAFT);

    expectArabic(
      screen,
      'الأجر الأساسي',
      `منحة (استحقاق)\n${formatAmount(-100).replace('-', '+')}`,
      `تسبقة (اقتطاع)\n${formatAmount(-50.125)}`,
      'الأجر الخام',
      'الاقتطاعات',
      'الصافي للدفع',
      'لا تعوّض هذه الوثيقة التصريح القانوني.',
    );
  });

  it('says which days the contract covers, and that nobody reads it on a closed account', async () => {
    const days = { firstDay: '2026-11-24', lastDay: '2026-11-30' };
    const screen = await openTheFirst({ ...DRAFT, employeeActive: false, partialMonth: days });
    expectArabic(
      screen,
      `من ${formatDay('2026-11-24')} إلى ${formatDay('2026-11-30')}`,
      'من أجر شهر كامل',
    );

    await screen.press('إصدار');

    expectArabic(screen, 'الحساب مغلق');
  });

  it('names what is wrong in a line, and says that it is already there', async () => {
    const screen = await openTheFirst(DRAFT, { [`POST ${ONE}/components`]: refusedInArabic });
    await screen.press('إضافة');
    expectArabic(screen, 'إضافة استحقاق أو اقتطاع', 'أدخل بيانًا لهذا السطر.', 'أدخل المبلغ.');

    await screen.type('البيان', 'منحة');
    await screen.type('المبلغ (د.ت)', '100');
    await screen.press('إضافة');
    expectArabic(screen, 'يوجد استحقاق «منحة» في هذه البطاقة.', 'لم يُضف السطر. سبب الرفض.');

    await screen.press('النوع. استحقاق');
    await screen.press('اقتطاع', 'radio');
    await screen.type('البيان', 'تسبقة');
    expectArabic(screen, 'يوجد اقتطاع «تسبقة» في هذه البطاقة.');
  });

  it('says why a line stays, and why nothing can be issued', async () => {
    const line = 'DELETE /api/hr/payslips/payslip-1/components/line-2';
    const screen = await openTheFirst(TOO_LOW, { [line]: refusedInArabic });

    await screen.press('إزالة: تسبقة');

    expectArabic(screen, 'لم تتم إزالة السطر. سبب الرفض.', 'الصافي للدفع سلبي');
  });

  it.each([
    ['issued', 'إصدار', 'إصدار بطاقة الخلاص هذه؟', 'لا يمكن تعديل بطاقة', 'لم يتم إصدار البطاقة.'],
    ['deleted', 'حذف', 'حذف هذه المسودة؟', 'تُمحى البطاقة وأسطرها.', 'لم يُحذف أي شيء.'],
  ])('is %s only once it is confirmed', async (_what, action, question, consequence, notDone) => {
    const screen = await openTheFirst(DRAFT, {
      [`POST ${ONE}/issue`]: refusedInArabic,
      [`DELETE ${ONE}`]: refusedInArabic,
    });

    await screen.press(action);
    expectArabic(screen, question, 'ليلى منصور، نوفمبر 2026', consequence);

    await screen.pressInDialog(action);
    expectArabic(screen, `${notDone} سبب الرفض.`);
  });
});

describe('an issued payslip in Arabic', () => {
  it('says since when, that its PDF is in French, and why it does not open', async () => {
    const screen = await openTheFirst(ISSUED, { 'POST /api/document-links': refusedInArabic });
    expectArabic(screen, `صدرت في ${formatDay('2026-12-01')}`, 'ملف PDF باللغة الفرنسية.');

    await screen.press('فتح ملف PDF');

    expectArabic(screen, 'لم تُفتح البطاقة. سبب الرفض.');
  });

  it('is cancelled with a reason, which the employee reads', async () => {
    const screen = await openTheFirst(ISSUED, { [`POST ${ONE}/cancel`]: refusedInArabic });

    await screen.press('إلغاء البطاقة');
    await screen.pressInDialog('إلغاء البطاقة');
    expectArabic(
      screen,
      'إلغاء بطاقة الخلاص هذه؟',
      'سيظهر السبب لـليلى منصور.',
      'سبب الإلغاء',
      'اذكر السبب.',
      'رجوع',
    );
  });

  it('keeps the trace of what was cancelled before it, and can be made again', async () => {
    const screen = await openTheFirst(CANCELLED, { 'POST /api/hr/payslips': refusedInArabic });
    const [net, reason] = [formatAmount(1450.5), 'منحة منسيّة'];

    expect(writtenOn(screen)).toEqual([
      `أُلغيت في ${formatDay('2026-12-23')}. السبب: ${reason}`,
      `تعوّض البطاقة الملغاة في ${formatDay('2026-12-02')} (الصافي ${net}). السبب: ${reason}`,
      `تعوّض البطاقة الصادرة في ${formatDay('2026-12-03')} والملغاة في ${formatDay('2026-12-10')} (الصافي ${net}). السبب: ${reason}`,
    ]);
    await screen.press('إعداد بطاقة جديدة');
    expectArabic(screen, 'ملغاة', 'لم يتم إعداد البطاقة الجديدة. سبب الرفض.');
  });

  it('is said not to have loaded', async () => {
    const screen = await openTheFirst(ISSUED, { [`GET ${ONE}`]: () => json(400, {}) });

    expectArabic(screen, 'تعذّر تحميل بطاقة الخلاص هذه.');
  });
});

it.each([
  [
    'en',
    'Open: ليلى منصور, November 2026',
    ['Gross: TND 1,550.500', 'Net pay: TND 1,500.375', 'Issued'],
    ['منحة (earning)', '+TND 100.000', 'تسبقة (deduction)', '-TND 50.125'],
    ['Issued on 01/12/2026', 'The PDF is in French.', 'Open the PDF', 'Cancel the payslip'],
  ],
  [
    'es',
    'Abrir: ليلى منصور, noviembre de 2026',
    ['Bruto: 1550,500 TND', 'Neto a pagar: 1500,375 TND', 'Emitida'],
    ['منحة (devengo)', '+100,000 TND', 'تسبقة (retención)', '-50,125 TND'],
    ['Emitida el 01/12/2026', 'El PDF está en francés.', 'Abrir el PDF', 'Anular la nómina'],
  ],
])('the payslips are written in %s too', async (language, open, listed, lines, around) => {
  const screen = await openPayslips(language, ISSUED);
  const written = () => screen.texts().map((text) => text.replace(/\s/g, ' '));
  expect(written()).toEqual(expect.arrayContaining(listed));

  await screen.press(open);

  expect(written()).toEqual(expect.arrayContaining([...lines, ...around]));
});

describe('the payslips of an employee', () => {
  function openMine(routes = withPayslip(ISSUED)) {
    visit('/manage/my-file', { tab: 'payslips' });
    return openFor({ language: 'ar', user: TEACHER }, <MyFileScreen />, routes);
  }

  it('are read in Arabic', async () => {
    const screen = await openMine();
    expectArabic(screen, 'تظهر كل بطاقة هنا فور إصدارها من الإدارة.', 'نوفمبر 2026', 'صادرة');

    await screen.press('فتح: نوفمبر 2026');

    expectArabic(screen, 'بطاقة خلاص', 'منحة (استحقاق)', 'ملف PDF باللغة الفرنسية.');
  });

  it('are said not to be there yet', async () => {
    const screen = await openMine(withNothing(withPayslip(ISSUED)));

    expectArabic(screen, 'لم تُصدر الإدارة أي بطاقة لك بعد.');
  });

  it('are said not to have loaded', async () => {
    const screen = await openMine(outOfReach(withPayslip(ISSUED)));

    expectArabic(screen, 'تعذّر تحميل بطاقات خلاصك.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });
});
