/** The canteen, the health records, the safety registers and the bus lines, in another language. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { ReactElement } from 'react';

import ManageCanteenScreen from '@/app/(app)/manage/canteen';
import ManageHealthScreen from '@/app/(app)/manage/health';
import ManageSecurityScreen from '@/app/(app)/manage/security';
import ManageTransportScreen from '@/app/(app)/manage/transport';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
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

/** Half past ten on Thursday 15 October, at school. */
const NOW = Date.parse('2026-10-15T09:30:00.000Z');
const LINA = 'لينا الطرابلسي';
const AT = '2026-10-14T13:30:00.000Z';

const pupil = (id: string, firstName: string) => ({
  id,
  firstName,
  lastName: 'الطرابلسي',
  classId: 'c1',
  className: 'القسم أ',
  photoUrl: null,
});

const COUSCOUS = { id: 'd1', name: 'كسكسي', allergens: ['لوز', 'غلوتين'], active: true };
const CAKE = { id: 'd2', name: 'مرطبات', allergens: [], active: true };

const MENU = {
  id: 'm1',
  date: '2026-10-15',
  starter: 'سلطة',
  main: 'سمك',
  dessert: 'تفاح',
  vegetarian: 'خضر',
  dishes: [COUSCOUS],
  allergens: COUSCOUS.allergens,
};

const meal = (id: string, rest: object = {}) => ({
  id,
  studentId: id,
  date: '2026-10-15T00:00:00.000Z',
  status: 'RESERVED',
  studentName: LINA,
  className: 'القسم أ',
  regime: 'HALAL',
  dietNotes: 'دجاج فقط',
  allergies: [{ source: 'HEALTH_RECORD', text: 'لوز' }],
  warnings: [{ dish: 'كسكسي', contains: 'لوز', allergy: 'لوز' }],
  ...rest,
});

const RECORD = {
  id: 'h1',
  studentId: 's1',
  studentName: LINA,
  bloodType: '+A',
  allergies: 'لوز',
  dietaryRestrictions: 'دون حليب',
  chronicConditions: 'ربو',
  medications: 'بخاخ',
  emergencyContactName: 'أمها',
  emergencyContactPhone: '20 000 002',
};

const incident = (id: string, rest: object = {}) => ({
  id,
  type: 'THEFT',
  severity: 'HIGH',
  location: 'المدخل',
  occurredAt: AT,
  description: 'اختفت حقيبة.',
  status: 'OPEN',
  ...rest,
});

const VISIT = {
  id: 'v1',
  visitorName: 'السيدة الغربي',
  reason: 'موعد',
  badgeNumber: '12',
  checkInAt: AT,
  checkOutAt: '2026-10-14T14:15:00.000Z',
};
const DRILL = { id: 'x1', type: 'FIRE', conductedAt: AT, durationMin: 5, notes: 'جرس ضعيف.' };

const line = (assignmentCount: number) => ({
  id: 'r1',
  name: 'خط الشمال',
  departureTime: '07:15',
  returnTime: '16:30',
  driverName: 'المنجي',
  status: 'ACTIVE',
  stops: [{ id: 'p1', name: 'المحطة', order: 1 }],
  assignmentCount,
  createdAt: '',
  updatedAt: '',
});

const refusal = () => json(409, { code: 'REFUSED', message: 'سبب الرفض.' });

const ROUTES: Routes = {
  'GET /api/canteen/reservations': () =>
    json(200, [meal('s1'), meal('s2', { status: 'CANCELLED', regime: 'STANDARD' })]),
  'GET /api/canteen-menus': () => pageOf(MENU),
  'GET /api/canteen/dishes': () => json(200, [COUSCOUS, CAKE]),
  'GET /api/students/directory': () => listOf(pupil('s1', 'لينا'), pupil('s2', 'آدم')),
  'GET /api/meal-plans': () =>
    listOf({ id: 'g1', studentId: 's1', regime: 'NO_PORK', allergies: 'لوز', notes: '' }),
  'GET /api/health-records': () => pageOf(RECORD),
  'GET /api/security-incidents': () =>
    pageOf(incident('i1'), incident('i2', { type: 'FIRE', severity: 'LOW', status: 'RESOLVED' })),
  'GET /api/visitor-logs': () => pageOf(VISIT),
  'GET /api/safety-drills': () => pageOf(DRILL),
  'GET /api/bus-routes': () => listOf(line(12)),
  'GET /api/transport-assignments': () => listOf({ id: 'seat1', studentId: 's1' }),
};

const NO_TAB = '';

async function open(page: ReactElement, tab = NO_TAB, routes: Routes = {}, language = 'ar') {
  const screen = await openFor({ language, user: DIRECTION }, page, { ...ROUTES, ...routes });
  if (tab) await screen.press(tab, 'tab');
  return screen;
}

// The part of a screen that is shown is in its address: each test opens the screen afresh.
beforeEach(() => {
  useFakeClock(NOW);
  visit('/manage');
});
afterEach(backToFrench);

const SCREENS: [name: string, page: ReactElement, tab: string][] = [
  ['the meals of the day', <ManageCanteenScreen key="meals" />, NO_TAB],
  ['the menus', <ManageCanteenScreen key="menus" />, 'القوائم'],
  ['the diets', <ManageCanteenScreen key="diets" />, 'الأنظمة الغذائية'],
  ['the health records', <ManageHealthScreen key="health" />, NO_TAB],
  ['the incidents', <ManageSecurityScreen key="incidents" />, NO_TAB],
  ['the visitors', <ManageSecurityScreen key="visitors" />, 'الزوار'],
  ['the drills', <ManageSecurityScreen key="drills" />, 'التمارين'],
  ['the bus lines', <ManageTransportScreen key="lines" />, NO_TAB],
];

/** Nothing on the screen, nor in what is read aloud, is left in French. */
function expectArabic(screen: Screen, said?: string): void {
  if (said) expect(screen.texts().join('\n')).toContain(said);
  expect(latinWordsOn(screen)).toEqual([]);
}

describe('in Arabic, no French word is left', () => {
  it.each(SCREENS)('on %s', async (_, page, tab) => {
    const screen = await open(page, tab);

    expect(screen.texts().length).toBeGreaterThan(3);
    expectArabic(screen);
  });

  it.each(SCREENS)('when there is nothing in %s', async (_, page, tab) => {
    const screen = await open(page, tab, withNothing(ROUTES));

    expect(screen.texts().length).toBeGreaterThan(1);
    expectArabic(screen);
  });

  it.each(SCREENS)('when %s could not be loaded', async (_, page, tab) => {
    const screen = await open(page, tab, outOfReach(ROUTES));

    expect(screen.allByRole('button', RETRY_IN_ARABIC).length).toBeGreaterThan(0);
    expectArabic(screen);
  });
});

describe('the kitchen in Arabic', () => {
  it('reads who to check first, and what to cook', async () => {
    const screen = await open(<ManageCanteenScreen />);

    expectArabic(screen, 'لينا الطرابلسي (القسم أ): كسكسي (لوز). المسجَّل: «لوز».');
    expect(screen.shows('وجبة واحدة: 1 حلال')).toBe(true);
  });

  it('is told that every meal is cancelled', async () => {
    const screen = await open(<ManageCanteenScreen />, NO_TAB, {
      'GET /api/canteen/reservations': () => json(200, [meal('s1', { status: 'CANCELLED' })]),
    });

    expectArabic(screen, 'لا توجد وجبات للتحضير: كلها ملغاة.');
  });
});

describe('a menu in Arabic', () => {
  it('says what is wrong, takes its dishes from the catalogue, then why it was refused', async () => {
    const screen = await open(<ManageCanteenScreen />, 'القوائم', {
      'POST /api/canteen-menus': refusal,
    });
    await screen.press('قائمة جديدة');
    await screen.type('التاريخ', '2026-1');
    await screen.press('إنشاء');
    expectArabic(screen, 'اكتب التاريخ هكذا');

    await screen.type('التاريخ', '2026-10-20');
    await screen.press('الأطباق. إضافة طبق…');
    expectArabic(screen, 'مسببات الحساسية غير مذكورة');
    await screen.press('مرطبات', 'radio');
    expect(screen.allByRole('button', 'إزالة مرطبات')).toHaveLength(1);
    await screen.press('إنشاء');
    expectArabic(screen, 'خطأ: سبب الرفض.');
  });

  it('is corrected or removed', async () => {
    const screen = await open(<ManageCanteenScreen />, 'القوائم', {
      'DELETE /api/canteen-menus/m1': refusal,
    });
    const [menu] = screen.allByRole('button').filter(({ props }) => {
      const name = props['aria-label'] ?? props.accessibilityLabel;
      return typeof name === 'string' && name.startsWith('تعديل قائمة يوم');
    });
    expect(menu).toBeDefined();
    const day = String(menu?.props['aria-label'] ?? menu?.props.accessibilityLabel);

    await screen.press(day);
    expectArabic(screen, day.replace('تعديل ', ''));
    await screen.press('إلغاء');

    await screen.press(day.replace('تعديل', 'حذف'));
    expectArabic(screen, 'لن يراها الأولياء بعد الآن.');
    await screen.pressInDialog('حذف');
    expectArabic(screen, 'لم يُحذف أي شيء. سبب الرفض.');
  });
});

describe('a diet in Arabic', () => {
  it('is found by the name of the pupil', async () => {
    const screen = await open(<ManageCanteenScreen />, 'الأنظمة الغذائية');
    expect(screen.shows('تلميذان')).toBe(true);

    await screen.type('البحث عن تلميذ', 'آدم');
    expectArabic(screen, 'تلميذ واحد من 2');
    await screen.type('البحث عن تلميذ', 'سامي');
    expectArabic(screen, 'لا توجد نتائج لـ «سامي»');
  });

  it('is written, then removed after a question', async () => {
    const screen = await open(<ManageCanteenScreen />, 'الأنظمة الغذائية', {
      'PATCH /api/meal-plans/g1': refusal,
      'DELETE /api/meal-plans/g1': refusal,
    });
    await screen.press(`${LINA}دون لحم خنزير · الحساسية: لوز`);
    expectArabic(screen, 'النظام الغذائي: لينا');
    await screen.press('حفظ');
    expectArabic(screen, 'خطأ: سبب الرفض.');

    await screen.press('حذف هذا النظام الغذائي');
    expectArabic(screen, 'تبقى المدوَّنة في الملف الصحي ظاهرة.');
  });
});

describe('a health record in Arabic', () => {
  it('says whose it must be, then why it was refused', async () => {
    const screen = await open(<ManageHealthScreen />, NO_TAB, {
      'POST /api/health-records': refusal,
    });
    await screen.press('ملف جديد');
    await screen.press('حفظ');
    expectArabic(screen, 'اختر التلميذ');

    await screen.press('التلميذ. اختر تلميذًا…');
    await screen.press('الطرابلسي آدم', 'radio');
    await screen.type('الحساسية', 'لوز');
    await screen.press('حفظ');
    expectArabic(screen, 'خطأ: سبب الرفض.');
  });

  it('is corrected or removed', async () => {
    const screen = await open(<ManageHealthScreen />);
    await screen.press(`تعديل ملف ${LINA}`);
    expectArabic(screen, `الملف الصحي: ${LINA}`);
    await screen.press('إلغاء');

    await screen.press(`حذف ملف ${LINA}`);
    expectArabic(screen, 'لا لغرفة التمريض ولا للمطعم');
  });
});

describe('the safety registers in Arabic', () => {
  it('say what is missing in an incident, then why it was refused', async () => {
    const screen = await open(<ManageSecurityScreen />, NO_TAB, {
      'POST /api/security-incidents': refusal,
    });
    await screen.press('إبلاغ');
    await screen.type('التاريخ', '2026-1');
    await screen.type('الساعة', '99');
    await screen.pressInDialog('إبلاغ');
    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'اكتب التاريخ هكذا: \u20682026-10-15\u2069',
        'اكتب الساعة هكذا: 14:30',
        'أدخل الوصف',
      ]),
    );
    expectArabic(screen);

    await screen.press('النوع. تسلّل');
    await screen.press('حريق', 'radio');
    await screen.press('الخطورة. متوسطة');
    await screen.press('عالية', 'radio');
    await screen.type('التاريخ', '2026-10-15');
    await screen.type('الساعة', '10:00');
    await screen.type('الوصف', 'دخان.');
    await screen.pressInDialog('إبلاغ');
    expectArabic(screen, 'خطأ: سبب الرفض.');
  });

  it('ask before an incident is closed or removed', async () => {
    const screen = await open(<ManageSecurityScreen />, NO_TAB, {
      'POST /api/security-incidents/i1/resolve': refusal,
    });
    const about = 'سرقة، ';
    const named = (label: string) =>
      screen
        .allByRole('button')
        .map(({ props }) => String(props['aria-label'] ?? props.accessibilityLabel ?? ''))
        .find((name) => name.startsWith(`${label}: ${about}`)) ?? label;

    await screen.press(named('تعليم كمُعالَجة'));
    expectArabic(screen, 'هل تمت معالجة الحادثة؟');
    await screen.pressInDialog('تعليم كمُعالَجة');
    expectArabic(screen, 'تبقى الحادثة مفتوحة. سبب الرفض.');
    await screen.press('إلغاء');

    await screen.press(named('حذف'));
    expectArabic(screen, 'إن تمت معالجتها، فالأفضل تعليمها كمُعالَجة.');
  });

  it('say what is missing in a visit, then why it was refused', async () => {
    const screen = await open(<ManageSecurityScreen />, 'الزوار', {
      'POST /api/visitor-logs': refusal,
    });
    await screen.press('زائر جديد');
    await screen.press('حفظ');
    expectArabic(screen, 'أدخل الاسم');

    await screen.type('اسم الزائر', 'السيدة الغربي');
    await screen.press('حفظ');
    expectArabic(screen, 'خطأ: سبب الرفض.');
  });

  it.each([
    ['الزوار', 'حذف: السيدة الغربي', 'من سجل الزوار.'],
    ['التمارين', 'حذف: حريق', 'من سجل السلامة.'],
  ])('ask before anything leaves the list of %s', async (tab, opener, lost) => {
    const screen = await open(<ManageSecurityScreen />, tab);
    const [button] = screen
      .allByRole('button')
      .map(({ props }) => String(props['aria-label'] ?? props.accessibilityLabel ?? ''))
      .filter((name) => name.startsWith(opener));
    await screen.press(button ?? opener);

    expectArabic(screen, lost);
  });

  it('say why a drill was refused', async () => {
    const screen = await open(<ManageSecurityScreen />, 'التمارين', {
      'POST /api/safety-drills': refusal,
    });
    await screen.press('تمرين جديد');
    await screen.press('النوع. حريق');
    await screen.press('زلزال', 'radio');
    await screen.press('حفظ');

    expectArabic(screen, 'خطأ: سبب الرفض.');
  });
});

describe('a bus line in Arabic', () => {
  it('says what is missing, then why it was refused', async () => {
    const screen = await open(<ManageTransportScreen />, NO_TAB, {
      'POST /api/bus-routes': refusal,
    });
    await screen.press('خط جديد');
    await screen.type('ساعة العودة', '99');
    await screen.press('إنشاء');
    expect(screen.texts().filter((text) => text === 'اكتب الساعة هكذا: 14:30')).toHaveLength(2);
    expectArabic(screen, 'أدخل الاسم');

    await screen.type('اسم الخط', 'خط الجنوب');
    await screen.type('ساعة الانطلاق', '07:15');
    await screen.type('ساعة العودة', '');
    await screen.press('إنشاء');
    expectArabic(screen, 'خطأ: سبب الرفض.');
  });

  it.each([
    [0, 'لا يوجد تلاميذ ملحقون به.'],
    [2, 'تلميذان ملحقان بهذا الخط'],
    [12, '12 تلميذًا'],
  ])('says what becomes of its %i pupils when it is removed', async (count, lost) => {
    const screen = await open(<ManageTransportScreen />, NO_TAB, {
      'GET /api/bus-routes': () => listOf(line(count)),
    });
    await screen.press('حذف: خط الشمال');

    expectArabic(screen, lost);
  });

  it('says how far a save went when it stops halfway', async () => {
    const screen = await open(<ManageTransportScreen />, NO_TAB, {
      'GET /api/transport-assignments': () => listOf(),
      'POST /api/transport-assignments': ({ body }) =>
        (body as { studentId: string }).studentId === 's2' ? refusal() : json(201, {}),
    });
    await screen.press('إلحاق تلاميذ: خط الشمال');
    expectArabic(screen);
    await screen.press('الكل');
    await screen.press('حفظ');

    expectArabic(screen, 'حُفظ تلميذ واحد من أصل 2. آدم الطرابلسي: سبب الرفض.');
  });
});

describe('the words chosen', () => {
  it.each([
    ['en', <ManageCanteenScreen key="en" />, 'Check before serving'],
    ['en', <ManageTransportScreen key="en-lines" />, '12 students · 1 stop'],
    ['es', <ManageHealthScreen key="es" />, 'Restricciones alimentarias: دون حليب'],
    ['es', <ManageSecurityScreen key="es-safety" />, 'Buscar un incidente'],
  ])('are those of a school in "%s"', async (language, page, said) => {
    const screen = await open(page, NO_TAB, {}, language);

    const spoken = screen.root
      .findAll(({ type }) => type === 'TextInput')
      .map(({ props }) => String(props.placeholder));
    expect([...screen.texts(), ...spoken].join('\n')).toContain(said);
  });
});
