/** The contracts of the staff, for the direction and for each employee, in another language. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import StaffFileScreen from '@/app/(app)/manage/hr';
import MyFileScreen from '@/app/(app)/manage/my-file';
import { formatDay } from '@/lib/api/school-day';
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
import { contractOf } from './support/staff-file';
import {
  LEILA,
  SAMI_WHO_LEFT,
  STAFF_IN_ARABIC,
  expectArabic,
  refusedInArabic,
  writtenOn,
} from './support/staff-file-in-arabic';
import { itIs } from './support/today';

const RUNNING = contractOf({ ...LEILA, notes: 'فترة تجريبية' });
const OVER = contractOf({
  ...SAMI_WHO_LEFT,
  id: 'contract-2',
  type: 'CDD',
  status: 'ENDED',
  endDate: '2026-10-15T00:00:00.000Z',
  weeklyHours: null,
});
const TO_COME = contractOf({
  ...LEILA,
  id: 'contract-3',
  type: 'VACATAIRE',
  startDate: '2027-01-04T00:00:00.000Z',
  weeklyHours: 2,
});

const ROUTES: Routes = {
  ...STAFF_IN_ARABIC,
  'GET /api/hr/contracts': () => listOf(RUNNING, OVER, TO_COME),
};

function openStaffFile(language: string, routes: Routes = {}) {
  visit('/manage/hr', {});
  return openFor({ language, user: DIRECTION }, <StaffFileScreen />, { ...ROUTES, ...routes });
}

const only = (contract: typeof RUNNING): Routes => ({
  'GET /api/hr/contracts': () => listOf(contract),
});

beforeEach(() => itIs('2026-12-23T09:00:00Z'));
afterEach(backToFrench);

describe('the contracts of the staff in Arabic', () => {
  it('say who, how much, for how long and what was noted', async () => {
    const screen = await openStaffFile('ar');

    expectArabic(
      screen,
      'العقود',
      '3 عقود',
      'عقد غير محدد المدة، ابتداءً من',
      'ساري المفعول',
      '35 ساعة في الأسبوع',
      'ملاحظات: فترة تجريبية',
      'سامي الغربي (حساب معطّل)',
      'عقد محدد المدة، من ',
      'منتهٍ',
      'عقد بالساعة',
      'قادم',
      'ساعتان في الأسبوع',
    );
  });

  it('say that there is none yet', async () => {
    expectArabic(await openStaffFile('ar', withNothing(ROUTES)), 'لا توجد عقود', 'ابدأ بإنشائه');
  });

  it('say that they did not load, and offer to try again', async () => {
    const screen = await openStaffFile('ar', outOfReach(ROUTES));

    expectArabic(screen, 'تعذّر تحميل العقود');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });

  it('are created from a form that names what is missing or impossible', async () => {
    const screen = await openStaffFile('ar');
    await screen.press('عقد جديد');
    expectArabic(screen, 'نوع العقد', 'الأجر الأساسي (د.ت)', 'لا تراها إلا الإدارة.');

    await screen.press('إنشاء العقد');
    expectArabic(screen, 'اختر موظفًا.', 'أدخل الأجر الأساسي.', 'اكتب التاريخ هكذا');

    await screen.type('الأجر الأساسي (د.ت)', '980,2505');
    await screen.type('البداية', '2027-01-04');
    await screen.type('النهاية', '2026-12-31');
    await screen.type('الساعات في الأسبوع', '90');
    await screen.press('إنشاء العقد');
    expectArabic(
      screen,
      'ثلاثة أرقام بعد الفاصلة',
      'لا يمكن أن يسبق تاريخ النهاية',
      'بين 1 و80 ساعة',
    );

    await screen.type('الأجر الأساسي (د.ت)', '99999999');
    await screen.press('إنشاء العقد');
    expectArabic(screen, 'هذا المبلغ كبير جدًا.');
  });

  it('say that the employees are missing when they cannot be read', async () => {
    const screen = await openStaffFile('ar', { 'GET /api/users/staff': () => json(403, {}) });

    await screen.press('عقد جديد');

    expectArabic(screen, 'تعذّر تحميل قائمة الموظفين.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });

  it('say how one that is over runs again', async () => {
    const screen = await openStaffFile('ar', only(OVER));

    const [first, last] = [formatDay('2026-09-01'), formatDay('2026-10-15')];
    await screen.press(`تعديل: سامي الغربي، عقد محدد المدة، من ${first} إلى ${last}`);

    expectArabic(
      screen,
      'تعديل العقد',
      'انتهى هذا العقد. يُستأنف إذا أدخلت تاريخ نهاية قادمًا.',
      'عند الزيادة، استعمل «تغيير الأجر»',
    );
    // A fixed-term contract does not do without an end.
    expect(screen.shows('أو مسحته')).toBe(false);
  });

  it('have a salary that changes from a day on, or says why it did not', async () => {
    const step = { id: 's1', effectiveOn: '2026-11-01', baseSalary: '1500' };
    const path = '/api/hr/contracts/contract-1/salary-steps';
    const screen = await openStaffFile('ar', {
      ...only({
        ...RUNNING,
        salarySteps: [step, { ...step, id: 's2', effectiveOn: '2099-01-01' }],
      }),
      [`POST ${path}`]: refusedInArabic,
      [`DELETE ${path}/s1`]: refusedInArabic,
    });
    expectArabic(screen, `منذ ${formatDay('2026-11-01')}`, `ابتداءً من ${formatDay('2099-01-01')}`);

    const since = `ابتداءً من ${formatDay('2026-09-01')}`;
    await screen.press(`تغيير الأجر: ليلى منصور، عقد غير محدد المدة، ${since}`);
    expectArabic(screen, 'عند بداية العقد', 'يُعتمد التغيير أثناء الشهر');
    await screen.press('حفظ');
    expectArabic(screen, 'أدخل الأجر الأساسي.', 'اكتب التاريخ هكذا');

    await screen.press(`إزالة: ابتداءً من ${formatDay('2026-11-01')}`);
    expectArabic(screen, 'لم تتم إزالة تغيير الأجر. سبب الرفض.');
    await screen.type('الأجر الأساسي الجديد (د.ت)', '1550');
    await screen.type('ابتداءً من', '2027-01-01');
    await screen.press('حفظ');
    expectArabic(screen, 'سبب الرفض.');
  });

  const ofLeila = (action: string) =>
    `${action}: ليلى منصور، عقد غير محدد المدة، ابتداءً من ${formatDay('2026-09-01')}`;

  it('ask before one is deleted, and say why it was refused', async () => {
    const screen = await openStaffFile('ar', {
      ...only(RUNNING),
      'DELETE /api/hr/contracts/contract-1': refusedInArabic,
    });

    await screen.press(ofLeila('حذف'));
    expectArabic(screen, 'حذف هذا العقد؟', 'عقد أُدخل خطأً');

    await screen.pressInDialog('حذف');
    expectArabic(screen, 'لم يُحذف أي شيء. سبب الرفض.');
  });

  it('ask for the last day of one and for the reason, and say why it was refused', async () => {
    const screen = await openStaffFile('ar', {
      ...only(RUNNING),
      'POST /api/hr/contracts/contract-1/end': refusedInArabic,
    });

    await screen.press(ofLeila('إنهاء'));
    expectArabic(screen, 'إنهاء هذا العقد؟', 'يتوقف العقد في نهاية هذا اليوم', 'آخر يوم عمل');
    await screen.type('آخر يوم عمل', '2026-08-31');
    await screen.press('إنهاء');
    expectArabic(screen, 'اختر يومًا بين بداية العقد', 'اختر سبب الانتهاء.');

    await screen.type('آخر يوم عمل', '2027-01-31');
    await screen.press('سبب الانتهاء. اختر السبب');
    await screen.press('استقالة', 'radio');
    await screen.press('إنهاء');
    expectArabic(screen, 'سبب الرفض.');
  });

  it('say what they still need, what is due, and how they ended', async () => {
    const screen = await openStaffFile('ar', {
      'GET /api/hr/contracts': () =>
        listOf(
          contractOf({ ...LEILA, type: 'CDD', endDate: '2027-01-10T00:00:00.000Z' }),
          contractOf({ ...OVER, endedOn: '2026-10-15', endReason: 'DISMISSAL' }),
          contractOf({ ...TO_COME, payBasis: 'HOURLY', trialEndDate: '2027-01-15' }),
        ),
    });

    expectArabic(
      screen,
      'للاستكمال: سبب تحديد المدة',
      'يحلّ أجله يوم',
      'سبب الانتهاء: طرد',
      'في الساعة',
      'فترة التجربة إلى غاية',
    );
  });
});

it.each([
  [
    'en',
    'Permanent contract, from 01/09/2026',
    'In force',
    '35 hours per week',
    'سامي الغربي (account deactivated)',
  ],
  [
    'es',
    'Contrato indefinido, desde el 01/09/2026',
    'En vigor',
    '35 horas por semana',
    'سامي الغربي (cuenta desactivada)',
  ],
])('the contracts are written in %s too', async (language, ...words) => {
  const screen = await openStaffFile(language);

  expect(screen.texts()).toEqual(expect.arrayContaining(words));
});

it('what was noted on a contract keeps its lines, each in its own direction', async () => {
  const screen = await openStaffFile(
    'fr',
    only(contractOf({ notes: "Période d'essai\nفترة تجريبية" })),
  );

  expect(writtenOn(screen)).toEqual(["Notes : Période d'essai\nفترة تجريبية"]);
});

it('the employees are offered in the order of the alphabet of the reader', async () => {
  const account = { email: 'a@school.test', createdAt: '2026-09-01T08:00:00.000Z' };
  const screen = await openStaffFile('ar', {
    'GET /api/users/staff': () =>
      listOf(
        { ...account, id: 'amine', firstName: 'Amine', lastName: 'Jebali', deletedAt: null },
        { ...account, id: 'amin', firstName: 'أمين', lastName: 'الجبالي', deletedAt: null },
      ),
  });

  await screen.press('عقد جديد');
  await screen.press('الموظف. اختر…');

  const offered = screen.allByRole('radio').map(({ props }) => props.accessibilityLabel as string);
  expect(offered).toEqual(['أمين الجبالي', 'ليلى منصور', 'Amine Jebali']);
});

describe('the contract of an employee', () => {
  function openMine(language: string, routes: Routes = {}) {
    visit('/manage/my-file', { tab: 'contract' });
    return openFor({ language, user: TEACHER }, <MyFileScreen />, { ...ROUTES, ...routes });
  }

  it('is written in Arabic, with its hours or without', async () => {
    const screen = await openMine('ar');

    expectArabic(
      screen,
      'العقد',
      'كما سجّلته الإدارة',
      'عقد غير محدد المدة',
      '35 ساعة في الأسبوع',
      'الساعات في الأسبوع: غير محدّدة',
    );
  });

  it('is said not to be there yet', async () => {
    expectArabic(await openMine('ar', withNothing(ROUTES)), 'لم تسجّل الإدارة عقدك بعد.');
  });

  it('is said not to have loaded', async () => {
    const screen = await openMine('ar', outOfReach(ROUTES));

    expectArabic(screen, 'تعذّر تحميل عقدك.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });

  it.each([
    ['en', 'Permanent contract', 'From 01/09/2026', 'Hours per week: not specified'],
    ['es', 'Contrato indefinido', 'Desde el 01/09/2026', 'Horas por semana: sin especificar'],
  ])('is written in %s too', async (language, ...words) => {
    const screen = await openMine(language);

    expect(screen.texts()).toEqual(expect.arrayContaining(words));
  });
});
