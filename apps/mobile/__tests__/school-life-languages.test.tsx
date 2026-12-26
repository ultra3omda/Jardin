/** What the staff writes about school life, in another language than French. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { ReactElement } from 'react';

import SchoolLifeScreen from '@/app/(app)/life';
import ManageActivitiesScreen from '@/app/(app)/manage/activities';
import ManageDisciplineScreen from '@/app/(app)/manage/discipline';
import ManageObservationsScreen from '@/app/(app)/manage/observations';
import { formatDay } from '@/lib/api/school-day';
import type { AuthUser } from '@/lib/auth/types';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { useFakeClock, type Screen } from '@/lib/test-utils/render';
import { TEACHER } from '@/lib/test-utils/sessions';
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

/** Half past ten on Thursday 15 October, at school. */
const NOW = Date.parse('2026-10-15T09:30:00.000Z');
const PHOTO = 'https://assets.klasso.test/a.jpg';

const LINA = 'لينا الطرابلسي';
const CLASS = { id: 'c1', name: 'القسم أ', level: 'التحضيري', schoolYear: '2026-2027' };

const pupil = (id: string, firstName: string) => ({
  id,
  firstName,
  lastName: 'الطرابلسي',
  classId: 'c1',
  className: CLASS.name,
  photoUrl: null,
});

const line = (studentId: string, firstName: string, status: string | null) => ({
  studentId,
  firstName,
  lastName: 'الطرابلسي',
  status,
  notes: null,
  recordedIn: null,
});

const entry = (rest: object = {}) => ({
  id: 'e1',
  studentId: 's1',
  studentName: LINA,
  date: '2026-10-15',
  meals: 'Tout mangé',
  nap: '1 h 30',
  mood: 'HAPPY',
  bathroom: 'مرتان',
  activitiesNote: 'رسم',
  generalNote: 'يوم جميل.',
  photoUrl: PHOTO,
  ...rest,
});

const activity = (id: string, rest: object = {}) => ({
  id,
  name: `رحلة ${id === 'a1' ? 'إلى الحديقة' : 'إلى المتحف'}`,
  description: 'رأى الأطفال الأسود.',
  category: 'OUTING',
  scheduledAt: '2026-10-14T13:30:00.000Z',
  durationMin: 90,
  location: 'الحديقة',
  responsibleUserId: null,
  responsibleName: 'أمل',
  classId: 'c1',
  className: CLASS.name,
  participantCount: 12,
  report: null,
  createdAt: '',
  updatedAt: '',
  ...rest,
});

const observation = (id: string, visibleToParent: boolean) => ({
  id,
  studentId: 's1',
  studentName: LINA,
  authorId: TEACHER.id,
  authorName: 'أمل',
  category: 'COGNITIF',
  title: visibleToParent ? 'الألوان' : 'الأرقام',
  content: 'تعرفها كلها.',
  observedAt: '2026-10-14T13:30:00.000Z',
  visibleToParent,
  batchId: null,
  media: [],
  canChange: true,
});

const incident = (id: string, rest: object = {}) => ({
  id,
  studentId: 's1',
  studentName: LINA,
  type: 'MAJOR',
  occurredAt: '2026-10-14T00:00:00.000Z',
  description: 'شجار في الساحة.',
  sanction: 'إنذار',
  status: 'OPEN',
  ...rest,
});

const refusal = () => json(409, { code: 'REFUSED', message: 'سبب الرفض.' });

const ROUTES: Routes = {
  'GET /api/classes': () => listOf(CLASS),
  'GET /api/students/directory': () => listOf(pupil('s1', 'لينا'), pupil('s2', 'آدم')),
  'GET /api/attendance/sheet': () =>
    json(200, {
      classId: 'c1',
      className: CLASS.name,
      date: '2026-10-15',
      lastSaved: null,
      lines: [line('s1', 'لينا', 'PRESENT'), line('s2', 'آدم', 'ABSENT'), line('s3', 'فرح', null)],
    }),
  'GET /api/journal': () => pageOf(entry()),
  'GET /api/activities': () =>
    pageOf(
      activity('a1'),
      activity('a2', { scheduledAt: null, durationMin: null, classId: null, className: null }),
    ),
  'GET /api/observations/feed': () => pageOf(observation('o1', true), observation('o2', false)),
  'GET /api/discipline': () =>
    pageOf(
      incident('i1'),
      incident('i2', { type: 'MINOR', status: 'RESOLVED', occurredAt: '2026-10-13T00:00:00.000Z' }),
    ),
};

const open = (page: ReactElement, routes: Routes = {}, user: AuthUser = TEACHER, language = 'ar') =>
  openFor({ language, user }, page, { ...ROUTES, ...routes });

beforeEach(() => useFakeClock(NOW));
afterEach(backToFrench);

const SCREENS: [name: string, page: ReactElement, user: AuthUser][] = [
  ['the journal', <SchoolLifeScreen key="journal" />, TEACHER],
  ['the activities', <ManageActivitiesScreen key="activities" />, DIRECTION],
  ['the observations', <ManageObservationsScreen key="observations" />, TEACHER],
  ['the incidents', <ManageDisciplineScreen key="incidents" />, DIRECTION],
];

/** Nothing on the screen, nor in what is read aloud, is left in French. */
function expectArabic(screen: Screen, said?: string): void {
  if (said) expect(screen.shows(said)).toBe(true);
  expect(latinWordsOn(screen)).toEqual([]);
}

describe('in Arabic, no French word is left', () => {
  it.each(SCREENS)('on %s', async (_, page, user) => {
    const screen = await open(page, {}, user);

    expect(screen.shows('الطرابلسي') || screen.shows('الحديقة')).toBe(true);
    expectArabic(screen);
  });

  it.each(SCREENS)('when there is nothing in %s', async (_, page, user) => {
    const screen = await open(page, withNothing(ROUTES), user);

    expect(screen.texts().length).toBeGreaterThan(1);
    expectArabic(screen);
  });

  it.each(SCREENS)('when %s could not be loaded', async (_, page, user) => {
    const screen = await open(page, outOfReach(ROUTES), user);

    expect(screen.allByRole('button', RETRY_IN_ARABIC).length).toBeGreaterThan(0);
    expectArabic(screen);
  });

  it('when only the entries of the journal could not be loaded', async () => {
    const screen = await open(<SchoolLifeScreen />, { 'GET /api/journal': () => json(400, {}) });

    expectArabic(screen, 'تعذّر تحميل اليوميات.');
  });

  it('on the activities a teacher sees beside the journal', async () => {
    const screen = await open(<SchoolLifeScreen />);
    await screen.press('الأنشطة', 'tab');

    expectArabic(screen, 'نشاط جديد');
  });
});

describe('an entry of the journal in Arabic', () => {
  it('says what is missing, then why it was refused', async () => {
    const screen = await open(<SchoolLifeScreen />, {
      'GET /api/journal': () => listOf(),
      'POST /api/journal': refusal,
    });
    await screen.press('إضافة تدوينة');
    await screen.press('حفظ');
    expectArabic(screen, 'دوّن شيئًا واحدًا على الأقل عن يوم الطفل.');

    await screen.press('التلميذ. اختر تلميذًا…');
    expectArabic(screen);
    await screen.press('الطرابلسي لينا', 'radio');
    await screen.type('كلمة اليوم', 'يوم جميل.');
    await screen.press('حفظ');
    expectArabic(screen, 'لم تُحفظ التدوينة. سبب الرفض.');
  });

  it('is completed, corrected and removed', async () => {
    const screen = await open(<SchoolLifeScreen />, { 'DELETE /api/journal/e1': refusal });
    await screen.press(`تعديل: ${LINA}`);
    expectArabic(screen, 'تعديل التدوينة');
    await screen.press('إلغاء');

    await screen.press(`حذف: ${LINA}`);
    expectArabic(screen, 'لن يراها الأولياء بعد الآن.');
    await screen.pressInDialog('حذف');
    expectArabic(screen, 'لم تُحذف التدوينة. سبب الرفض.');
  });

  it('leads back to the last day that was written', async () => {
    const screen = await open(<SchoolLifeScreen />, {
      'GET /api/journal': ({ query }) =>
        query.date ? listOf() : listOf(entry({ date: '2026-10-09' })),
    });

    expectArabic(screen, 'لا شيء مدوَّن ليوم');
    expect(screen.shows('عرض يوم')).toBe(true);
  });

  it('is written for the whole class in one go', async () => {
    const screen = await open(<SchoolLifeScreen />, { 'POST /api/journal/bulk': refusal });
    await screen.press('تعبئة للقسم كله');
    expectArabic(screen, 'طفل واحد من أصل 3 لديه تدوينة. كل شيء محفوظ.');

    await screen.press('آدم الطرابلسي (غائب). لا شيء مدوَّن');
    await screen.type('الأنشطة: آدم الطرابلسي', 'رسم');
    expectArabic(screen, 'تغيير واحد غير محفوظ.');
    await screen.press('حفظ اليوميات');
    expectArabic(screen, 'لم تُحفظ اليوميات. سبب الرفض.');
    await screen.press('إغلاق');
    expectArabic(screen, 'تغيير واحد غير محفوظ، سيضيع.');
  });
});

describe('an activity in Arabic', () => {
  it('says what is missing, then why it was refused', async () => {
    const screen = await open(<ManageActivitiesScreen />, { 'POST /api/activities': refusal });
    await screen.press('نشاط جديد');
    await screen.type('التاريخ', '2026-1');
    await screen.type('الساعة', '9');
    await screen.type('المدة (بالدقائق)', '0');
    await screen.press('إنشاء');
    expectArabic(screen, 'عدد الدقائق، من 1 إلى');

    await screen.type('الاسم', 'رسم');
    await screen.type('التاريخ', '2026-10-15');
    await screen.type('الساعة', '09:00');
    await screen.type('المدة (بالدقائق)', '');
    await screen.press('إنشاء');
    expectArabic(screen, 'لم يُحفظ النشاط. سبب الرفض.');
  });

  it.each([
    [{ present: 0, late: 0 }, 'لم يحضر أي تلميذ في ذلك اليوم: لم يُسجَّل أحد.'],
    [{ present: 3, late: 0 }, 'تم التسجيل: 3 تلاميذ.'],
    [{ present: 10, late: 2 }, 'تم التسجيل: 12 تلميذًا، عدد المتأخرين منهم 2.'],
  ])('tells who was enrolled when %o came', async (came, said) => {
    const screen = await open(<ManageActivitiesScreen />, {
      'POST /api/activities/a1/participations/fill-from-attendance': () =>
        json(201, { items: [], total: 12, added: 12, ...came }),
    });
    await screen.press('تسجيل الحاضرين: رحلة إلى الحديقة');
    await screen.type('يوم المناداة', '2026');
    expectArabic(screen, 'اكتب التاريخ هكذا');
    await screen.type('يوم المناداة', '2026-10-14');
    await screen.press('تسجيل الحاضرين');

    expectArabic(screen, said);
  });

  it('is not filled, or not removed, for a reason', async () => {
    const screen = await open(<ManageActivitiesScreen />, {
      'POST /api/activities/a1/participations/fill-from-attendance': refusal,
      'DELETE /api/activities/a1': refusal,
    });
    await screen.press('تسجيل الحاضرين: رحلة إلى الحديقة');
    await screen.press('تسجيل الحاضرين');
    expectArabic(screen, 'لم يُسجَّل الحاضرون. سبب الرفض.');
    await screen.press('إلغاء');

    await screen.press('حذف: رحلة إلى الحديقة');
    expectArabic(screen, 'لن يراه الأولياء ولا الفريق بعد الآن.');
    await screen.pressInDialog('حذف');
    expectArabic(screen, 'لم يُحذف النشاط. سبب الرفض.');
  });
});

describe('an observation in Arabic', () => {
  it('says what is missing, why it was refused, then that it is there', async () => {
    let isDown = true;
    const screen = await open(<ManageObservationsScreen />, {
      'POST /api/observations': () => (isDown ? refusal() : json(201, observation('o3', true))),
    });
    await screen.press('إنشاء');
    expect(screen.texts()).toEqual(
      expect.arrayContaining(['اختر التلميذ', 'أدخل العنوان', 'أدخل النص']),
    );
    expectArabic(screen);

    await screen.press('التلميذ. اختر تلميذًا…');
    await screen.press('الطرابلسي لينا', 'radio');
    await screen.type('العنوان', 'الألوان');
    await screen.type('الملاحظة', 'تعرفها كلها.');
    await screen.press('إنشاء');
    expectArabic(screen, 'لم تُحفظ الملاحظة. سبب الرفض.');

    isDown = false;
    await screen.press('إنشاء');
    expectArabic(screen, 'أُنشئت الملاحظة.');
  });

  it.each([
    ['إخفاء عن الأولياء: الألوان', 'إخفاء', 'ما زال الأولياء يرون هذه الملاحظة. سبب الرفض.'],
    ['إظهار للأولياء: الأرقام', 'إظهار', 'تبقى الملاحظة خاصة بالفريق. سبب الرفض.'],
    ['حذف: الألوان', 'حذف', 'لم تُحذف الملاحظة. سبب الرفض.'],
    ['حذف: الأرقام', 'حذف', 'لم تُحذف الملاحظة. سبب الرفض.'],
  ])('asks before "%s"', async (opener, confirm, notDone) => {
    const screen = await open(<ManageObservationsScreen />, {
      'PATCH /api/observations/o1': refusal,
      'PATCH /api/observations/o2': refusal,
      'DELETE /api/observations/o1': refusal,
      'DELETE /api/observations/o2': refusal,
    });
    await screen.press(opener);
    expectArabic(screen, 'عن لينا الطرابلسي');

    await screen.pressInDialog(confirm);
    expectArabic(screen, notDone);
  });
});

describe('an incident in Arabic', () => {
  it('says what is missing, then why it was refused', async () => {
    const screen = await open(
      <ManageDisciplineScreen />,
      { 'POST /api/discipline': refusal },
      DIRECTION,
    );
    await screen.press('الإبلاغ عن حادثة');
    await screen.type('التاريخ', '2026-1');
    await screen.press('إبلاغ');
    expectArabic(screen, 'أدخل الوصف');

    await screen.press('الخطورة. بسيطة');
    await screen.press('رفت مؤقت', 'radio');
    await screen.press('التلميذ. اختر تلميذًا…');
    await screen.press('الطرابلسي لينا', 'radio');
    await screen.type('التاريخ', '2026-10-15');
    await screen.type('الوصف', 'شجار');
    await screen.press('إبلاغ');
    expectArabic(screen, 'لم تُحفظ الحادثة. سبب الرفض.');
  });

  it('is resolved or removed after a question', async () => {
    const screen = await open(
      <ManageDisciplineScreen />,
      { 'POST /api/discipline/i1/resolve': refusal, 'DELETE /api/discipline/i1': refusal },
      DIRECTION,
    );
    const about = `${LINA}، ${formatDay('2026-10-14')}`;
    await screen.press(`إنهاء: ${about}`);
    expectArabic(screen, 'لا يمكن إعادة فتح حادثة منتهية.');
    await screen.pressInDialog('إنهاء');
    expectArabic(screen, 'ما زالت الحادثة جارية. سبب الرفض.');
    await screen.press('إلغاء');

    await screen.press(`حذف: ${about}`);
    expectArabic(screen, 'ستختفي أيضًا عن الأولياء.');
    await screen.pressInDialog('حذف');
    expectArabic(screen, 'لم تُحذف الحادثة. سبب الرفض.');
  });
});

describe('the words chosen', () => {
  it('are those of an English school', async () => {
    const screen = await open(<ManageDisciplineScreen />, {}, DIRECTION, 'en');

    expect(screen.texts()).toEqual(expect.arrayContaining(['Serious', '13/10/2026', 'Resolved']));
  });

  it('are those of a Spanish teacher', async () => {
    const screen = await open(<SchoolLifeScreen />, {}, TEACHER, 'es');
    await screen.press('Rellenar para la clase');

    expect(screen.shows('1 de 3 niños tiene una entrada. Todo está guardado.')).toBe(true);
  });
});
