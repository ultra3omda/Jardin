/** The leave of the staff, for the direction and for each employee, in another language. */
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
import { leaveOf } from './support/staff-file';
import {
  LEILA,
  SAMI_WHO_LEFT,
  STAFF_IN_ARABIC,
  expectArabic,
  refusedInArabic,
  writtenOn,
} from './support/staff-file-in-arabic';
import { itIs } from './support/today';

const ASKED = leaveOf({ ...LEILA, reason: 'زفاف' });
const REFUSED = leaveOf({
  ...SAMI_WHO_LEFT,
  id: 'leave-2',
  type: 'SICK',
  status: 'REJECTED',
  endDate: '2027-01-04T00:00:00.000Z',
  days: 1,
  reviewNote: 'الشهادة ناقصة',
});
const OF_THE_READER = leaveOf({
  userId: DIRECTION.id,
  employeeName: 'أمل الطرابلسي',
  id: 'leave-3',
  type: 'UNPAID',
  days: 2,
});
const ACCEPTED = leaveOf({ ...LEILA, status: 'APPROVED' });

/** Three days more than the year allows. */
const BALANCE = { year: 2026, allowanceDays: 21, takenDays: 24, remainingDays: -3 };

const ROUTES: Routes = {
  ...STAFF_IN_ARABIC,
  'GET /api/hr/leaves': () => listOf(ASKED, REFUSED, OF_THE_READER),
  'GET /api/hr/leaves/balance': () => json(200, BALANCE),
};

const only = (leave: typeof ASKED): Routes => ({ 'GET /api/hr/leaves': () => listOf(leave) });

function openLeaves(language: string, routes: Routes = {}) {
  visit('/manage/hr', { tab: 'leaves' });
  return openFor({ language, user: DIRECTION }, <StaffFileScreen />, { ...ROUTES, ...routes });
}

/** The days of the leave that is asked for, as the reader's language writes them. */
const theDays = () => `من ${formatDay('2027-01-04')} إلى ${formatDay('2027-01-06')}`;

beforeEach(() => itIs('2026-12-23T09:00:00Z'));
afterEach(backToFrench);

describe('the leave of the staff in Arabic', () => {
  it('says who asks, for which days, why, and what was answered', async () => {
    const screen = await openLeaves('ar');

    expectArabic(
      screen,
      '3 طلبات',
      `إجازة خالصة الأجر، ${theDays()} (3 أيام)`,
      'في الانتظار',
      'السبب: زفاف',
      `إجازة مرضية، يوم ${formatDay('2027-01-04')} (يوم واحد)`,
      'مرفوض',
      'الرد: الشهادة ناقصة',
      'إجازة دون أجر، ',
      '(يومان)',
      'يجب أن يردّ عليه شخص آخر من الإدارة.',
    );
  });

  it('says that nobody asked for any yet, or that none has the chosen status', async () => {
    const screen = await openLeaves('ar', withNothing(ROUTES));
    expectArabic(screen, 'لا توجد طلبات', 'يقدّم الموظفون طلباتهم من «ملفي».');

    await screen.press('الحالة. كل الحالات');
    await screen.press('موافق عليه', 'radio');

    expectArabic(screen, 'لا توجد طلبات بالحالة «موافق عليه»', 'اختر حالة أخرى');
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openLeaves('ar', outOfReach(ROUTES));

    expectArabic(screen, 'تعذّر تحميل الإجازات.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });

  it('is asked for from a form that names what is wrong', async () => {
    const screen = await openLeaves('ar', { 'POST /api/hr/leaves': refusedInArabic });
    await screen.press('طلب إجازة');
    expectArabic(screen, 'لفائدة', 'نوع الإجازة', 'آخر يوم في الإجازة.');

    await screen.press('إرسال الطلب');
    expectArabic(screen, 'اختر موظفًا.');
    await screen.press('لفائدة. اختر…');
    await screen.press('نفسي', 'radio');
    expectArabic(screen, 'الإجازة خالصة الأجر في 2026: أُخذ 24 يومًا من أصل 21، أي بزيادة 3.');

    await screen.type('البداية', '2027-01-06');
    await screen.type('النهاية', '2027-01-04');
    await screen.press('إرسال الطلب');
    expectArabic(screen, 'لا يمكن أن يسبق تاريخ النهاية تاريخ البداية.');

    await screen.type('النهاية', '2062-01-06');
    await screen.press('إرسال الطلب');
    expectArabic(screen, 'هذه التواريخ بعيدة جدًا عن اليوم');

    await screen.type('النهاية', '06/01/2027');
    await screen.press('إرسال الطلب');
    expectArabic(screen, 'اكتب التاريخ هكذا');

    await screen.type('النهاية', '٢٠٢٧-٠١-٠٦');
    await screen.press('إرسال الطلب');
    expectArabic(screen, 'سبب الرفض.');
  });

  it('asks before it is approved, with what is left of the paid leave', async () => {
    const screen = await openLeaves('ar', {
      ...only(ASKED),
      'GET /api/hr/leaves/balance': () =>
        json(200, { ...BALANCE, year: 2027, takenDays: 5, remainingDays: 16 }),
      'POST /api/hr/leaves/leave-1/review': refusedInArabic,
    });

    await screen.press(`موافقة: ليلى منصور، ${theDays()}`);
    expectArabic(
      screen,
      'الموافقة على هذه الإجازة؟',
      `إجازة خالصة الأجر ${theDays()}، لفائدة ليلى منصور.`,
      'الإجازة خالصة الأجر في 2027: أُخذت 5 أيام من أصل 21، ويبقى 16.',
      'يصل إشعار إلى ليلى منصور.',
    );

    await screen.pressInDialog('موافقة');
    expectArabic(screen, 'لم تتم الموافقة على الإجازة. سبب الرفض.');
  });

  it('asks before it is approved though what is left could not be read', async () => {
    const screen = await openLeaves('ar', {
      ...only(ASKED),
      'GET /api/hr/leaves/balance': () => json(400, {}),
    });

    await screen.press(`موافقة: ليلى منصور، ${theDays()}`);

    expectArabic(screen, 'تعذّرت قراءة رصيد الإجازات.');
  });

  it('is refused with a reason, which the employee reads', async () => {
    const screen = await openLeaves('ar', {
      ...only(ASKED),
      'POST /api/hr/leaves/leave-1/review': refusedInArabic,
    });

    await screen.press(`رفض: ليلى منصور، ${theDays()}`);
    await screen.pressInDialog('رفض');
    expectArabic(
      screen,
      'رفض هذه الإجازة؟',
      'سيظهر سبب الرفض لـليلى منصور.',
      'سبب الرفض',
      'اذكر السبب.',
    );

    await screen.type('سبب الرفض', 'فترة امتحانات');
    await screen.pressInDialog('رفض');
    expectArabic(screen, 'سبب الرفض.');
  });

  it.each([
    ['a request', ASKED, 'إلغاء هذا الطلب؟', 'يختفي الطلب من القائمة.', 'إلغاء الطلب'],
    ['an accepted leave', ACCEPTED, 'إلغاء هذه الإجازة؟', 'بعلامة «ملغى»', 'إلغاء الإجازة'],
  ])('asks before %s is cancelled', async (_what, leave, question, consequence, confirm) => {
    const screen = await openLeaves('ar', {
      ...only(leave),
      'DELETE /api/hr/leaves/leave-1': refusedInArabic,
    });

    await screen.press(`إلغاء: ليلى منصور، ${theDays()}`);
    expectArabic(screen, question, consequence, 'رجوع');

    await screen.pressInDialog(confirm);
    expectArabic(screen, 'لم يُلغَ أي شيء. سبب الرفض.');
  });
});

it.each([
  [
    'en',
    'Paid leave, from 04/01/2027 to 06/01/2027 (3 days)',
    'Reason: زفاف',
    'Pending',
    'Sick leave, on 04/01/2027 (1 day)',
    'Answer: الشهادة ناقصة',
    'Refused',
    'Someone else in the school management must answer it.',
  ],
  [
    'es',
    'Permiso retribuido, del 04/01/2027 al 06/01/2027 (3 días)',
    'Motivo: زفاف',
    'Pendiente',
    'Baja por enfermedad, del 04/01/2027 (1 día)',
    'Respuesta: الشهادة ناقصة',
    'Rechazado',
    'Otra persona de la dirección debe responder.',
  ],
])('the leave of the staff is written in %s too', async (language, ...words) => {
  const screen = await openLeaves(language);

  expect(screen.texts()).toEqual(expect.arrayContaining(words));
});

it('what people wrote about a leave keeps its lines, each in its own direction', async () => {
  const [reason, reviewNote] = ['Mariage de ma sœur\nزفاف أختي', "D'accord.\nموافق."];

  const screen = await openLeaves('fr', only({ ...ACCEPTED, reason, reviewNote }));

  expect(writtenOn(screen)).toEqual([`Motif : ${reason}`, `Réponse : ${reviewNote}`]);
});

describe('the leave of an employee', () => {
  function openMine(language: string, routes: Routes = {}) {
    visit('/manage/my-file', { tab: 'leaves' });
    return openFor({ language, user: TEACHER }, <MyFileScreen />, { ...ROUTES, ...routes });
  }

  it('is written in Arabic, with what was asked and answered', async () => {
    expectArabic(
      await openMine('ar'),
      'الإجازة خالصة الأجر في 2026: أُخذ 24 يومًا من أصل 21، أي بزيادة 3.',
      'تردّ الإدارة على طلباتك',
      'إجازة خالصة الأجر',
      `${theDays()} (3 أيام)`,
      'السبب: زفاف',
      'إجازة مرضية',
      'الرد: الشهادة ناقصة',
    );
  });

  it('is said not to be there yet', async () => {
    expectArabic(await openMine('ar', withNothing(ROUTES)), 'لم تطلب أي إجازة بعد.');
  });

  it('is said not to have loaded', async () => {
    const screen = await openMine('ar', outOfReach(ROUTES));

    expectArabic(screen, 'تعذّر تحميل إجازاتك.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });

  it('is taken back only once it is confirmed', async () => {
    const screen = await openMine('ar', {
      ...only(ASKED),
      'DELETE /api/hr/leaves/leave-1': refusedInArabic,
    });

    await screen.press(`إلغاء الطلب: ${theDays()}`);
    expectArabic(
      screen,
      'إلغاء هذا الطلب؟',
      `الإجازة المطلوبة ${theDays()}. لن تحتاج الإدارة إلى الرد عليها.`,
    );

    await screen.pressInDialog('إلغاء الطلب');
    expectArabic(screen, 'لم يتم إلغاء الطلب. سبب الرفض.');
  });

  it.each([
    [
      'en',
      'Paid leave in 2026: 24 days taken out of 21, which is 3 too many.',
      'From 04/01/2027 to 06/01/2027 (3 days)',
      'Cancel the request',
    ],
    [
      'es',
      'Permisos retribuidos en 2026: 24 días disfrutados de 21, es decir, 3 de más.',
      'Del 04/01/2027 al 06/01/2027 (3 días)',
      'Anular la solicitud',
    ],
  ])('is written in %s too', async (language, ...words) => {
    const screen = await openMine(language);

    expect(screen.texts()).toEqual(expect.arrayContaining(words));
  });
});
