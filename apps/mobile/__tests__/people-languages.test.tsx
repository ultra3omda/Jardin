/** The pupils, the accounts of the school and its subjects, in another language. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('@/lib/test-utils/expo-router-mock'),
  Link: ({ children }: { children: unknown }) => children,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { ReactElement } from 'react';

import DirectoryScreen from '@/app/(app)/manage/directory';
import ManageSubjectsScreen from '@/app/(app)/manage/subjects';
import EditStudentScreen from '@/app/(app)/students/edit/[id]';
import StudentDetailScreen from '@/app/(app)/students/[id]';
import StudentsListScreen from '@/app/(app)/students/index';
import NewStudentScreen from '@/app/(app)/students/new';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER } from '@/lib/test-utils/sessions';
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

const LINA = 'لينا الطرابلسي';

const inClass = (id: string, firstName: string) => ({
  id,
  firstName,
  lastName: 'الطرابلسي',
  classId: 'c1',
  className: 'القسم أ',
  photoUrl: null,
});

const FILE = {
  id: 'p1',
  tenantId: 't1',
  firstName: 'لينا',
  lastName: 'الطرابلسي',
  dateOfBirth: '2018-09-15',
  sex: 'F',
  classroom: 'أ',
  classId: 'c1',
  class: { id: 'c1', name: 'أ', level: 'الأولى' },
  enrollmentDate: '2024-09-01',
  photoUrl: null,
  status: 'ACTIVE',
  archivedAt: null as string | null,
  nationality: 'TN',
  siblingsCount: 1,
  motherTongue: 'fr',
  parentEmail: 'nadia@school.test',
  previousSchooling: null,
  addressLine: 'نهج الزيتون',
  city: 'تونس',
  country: 'DZ',
  medicalNotes: 'ربو',
};

const account = (id: string, firstName: string, deletedAt: string | null = null) => ({
  id,
  firstName,
  lastName: 'الغربي',
  email: `${id}@school.test`,
  role: 'TEACHER',
  createdAt: '2026-09-01T08:00:00.000Z',
  deletedAt,
  hasAccess: true,
});

const subject = (id: string, name: string, isUsed: boolean) => ({
  id,
  name,
  emoji: null,
  coefficient: 1.5,
  levels: [],
  archivedAt: null,
  isUsed,
});

const REFUSED = () => json(409, { code: 'ANY', message: 'سبب الرفض.' });

const ROUTES: Routes = {
  'GET /api/students/directory': () => listOf(inClass('p1', 'لينا'), inClass('p2', 'آدم')),
  'GET /api/students': () => listOf(),
  'GET /api/students/my-children': () => json(200, [inClass('p1', 'لينا')]),
  'GET /api/students/p1': () => json(200, FILE),
  'GET /api/classes': () =>
    listOf({ id: 'c1', name: 'أ', level: 'الأولى', schoolYear: '2026-2027', studentCount: 2 }),
  'GET /api/users/teachers': () =>
    listOf(account('karim', 'كريم'), account('salma', 'سلمى', '2027-01-04T08:00:00.000Z')),
  'GET /api/users/parents': () => listOf(account('nadia', 'نادية')),
  'GET /api/parent-relations': () =>
    listOf({
      id: 'l1',
      parentUserId: 'nadia',
      relationType: 'MOTHER',
      isPrimaryContact: true,
      parent: { ...account('nadia', 'نادية'), isActive: true, phone: '20 123 456' },
    }),
  'GET /api/users/staff': () => listOf(account('amel', 'أمل')),
  'GET /api/subjects': () =>
    listOf(subject('s1', 'الرياضيات', true), subject('s2', 'الرسم', false)),
};

const openIn = (language: string, page: ReactElement, routes: Routes = {}, user = DIRECTION) =>
  openFor({ language, user }, page, { ...ROUTES, ...routes });

function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

beforeEach(() => visit('/students/p1', { id: 'p1' }));
afterEach(backToFrench);

describe.each([
  ['the pupils', <StudentsListScreen key="students" />, 'لا يوجد تلاميذ'],
  ['the accounts', <DirectoryScreen key="directory" />, 'لا توجد حسابات'],
  ['the subjects', <ManageSubjectsScreen key="subjects" />, 'لا توجد مواد'],
])('the list of %s in Arabic', (_name, page, whenEmpty) => {
  it('is written in Arabic', async () => {
    const screen = await openIn('ar', page);

    expectArabic(screen);
  });

  it('says that there is nothing yet', async () => {
    const screen = await openIn('ar', page, withNothing(ROUTES));

    expectArabic(screen, whenEmpty);
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openIn('ar', page, outOfReach(ROUTES));

    expectArabic(screen, 'تعذّر تحميل');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });
});

describe('the pupils', () => {
  it('are counted and searched in the words of the reader', async () => {
    const screen = await openIn('ar', <StudentsListScreen />);
    expectArabic(screen, 'تلميذان', 'القسم أ');

    await screen.type('البحث عن تلميذ', 'آدم');
    expectArabic(screen, 'تلميذ واحد من 2');

    await screen.type('البحث عن تلميذ', 'سارة');
    expectArabic(screen, 'سارة');

    await screen.press('المؤرشفون', 'tab');
    await screen.type('البحث عن تلميذ', '');
    expectArabic(screen, 'لا يوجد تلاميذ مؤرشفون');
  });

  it('are the children of a parent', async () => {
    const screen = await openIn('ar', <StudentsListScreen />, {}, PARENT);

    // « Prénom Nom », as everywhere a parent reads the name of their child.
    expectArabic(screen, 'لينا الطرابلسي');
  });

  it('say that a parent has no child linked yet', async () => {
    const screen = await openIn('ar', <StudentsListScreen />, withNothing(ROUTES), PARENT);

    expectArabic(screen, 'لا يوجد أي طفل مرتبط بحسابك');
  });
});

describe('the file of a pupil', () => {
  it('is written in Arabic, with the names of countries and languages', async () => {
    const screen = await openIn('ar', <StudentDetailScreen />);

    expectArabic(screen, LINA, 'القسم أ', 'أنثى', 'تونس', 'الجزائر', 'الفرنسية', 'ربو');
    expectArabic(screen, 'الأولياء والأوصياء', 'الأم', 'جهة الاتصال الرئيسية', 'مراسلة');
  });

  it.each([
    ['en', 'Date of birth', 'Tunisia'],
    ['es', 'Fecha de nacimiento', 'Túnez'],
  ])('is written in %s too', async (language, label, country) => {
    const screen = await openIn(language, <StudentDetailScreen />);

    expect(screen.texts()).toEqual(expect.arrayContaining([label, country]));
  });

  it('asks before it is archived, and says why it was refused', async () => {
    const screen = await openIn('ar', <StudentDetailScreen />, {
      'DELETE /api/students/p1': REFUSED,
    });

    await screen.press('أرشفة التلميذ');
    expectArabic(screen, `أرشفة ${LINA}؟`, 'لا يُمحى شيء', '«المؤرشفون»');

    await screen.pressInDialog('أرشفة');
    expectArabic(screen, 'سبب الرفض.');
  });

  it('says that it is archived', async () => {
    const screen = await openIn('ar', <StudentDetailScreen />, {
      'GET /api/students/p1': () => json(200, { ...FILE, archivedAt: '2027-01-05T09:00:00.000Z' }),
    });

    expectArabic(screen, 'هذا الملف مؤرشف');
    expect(screen.allByRole('button', 'استعادة')).toHaveLength(1);
  });

  it.each([
    ['is unknown', 404, 'لم يُعثر على التلميذ.'],
    ['did not load', 400, 'تعذّر تحميل ملف التلميذ.'],
  ])('says that it %s', async (_what, status, text) => {
    const screen = await openIn('ar', <StudentDetailScreen />, {
      'GET /api/students/p1': () => json(status, {}),
    });

    expectArabic(screen, text);
  });
});

describe('the form of a pupil', () => {
  it('names what is missing', async () => {
    const screen = await openIn('ar', <NewStudentScreen />);

    await screen.press('تسجيل التلميذ');

    expectArabic(screen, 'أدخل الاسم', 'أدخل اللقب', 'اختر الجنس', 'اختر القسم', 'اختر الوليّ');
  });

  it('opens the account of a parent on the spot', async () => {
    const screen = await openIn('ar', <NewStudentScreen />, {
      'POST /api/users/parents': () =>
        json(201, { ...account('zohra', 'زهرة'), tempPassword: '4821' }),
    });

    await screen.press('إنشاء حساب وليّ جديد');
    await screen.press('إنشاء');
    expectArabic(screen, 'وليّ جديد', 'تحقّق من البريد الإلكتروني.', 'أدخل رقم الهاتف');
  });

  it('is filled in with the file, and says why it was not saved', async () => {
    const screen = await openIn('ar', <EditStudentScreen />, { 'PATCH /api/students/p1': REFUSED });
    expectArabic(screen, 'يُغيَّر الوليّ على الموقع');

    await screen.type('المدينة', 'سوسة');
    await screen.press('حفظ');

    expectArabic(screen, 'سبب الرفض.');
  });

  it.each([
    ['added', <NewStudentScreen key="new" />, 'الإدارة وحدها يمكنها إضافة تلميذ.'],
    ['edited', <EditStudentScreen key="edit" />, 'الإدارة وحدها يمكنها تعديل بيانات التلميذ.'],
  ])('is for the direction only when a pupil is %s', async (_what, page, text) => {
    const screen = await openIn('ar', page, {}, TEACHER);

    expectArabic(screen, text);
  });
});

describe('the accounts', () => {
  it('are closed after a question that says what changes', async () => {
    const screen = await openIn('ar', <DirectoryScreen />, {
      'PATCH /api/users/teachers/karim': REFUSED,
    });
    expectArabic(screen, 'حساب معطّل');
    expect(screen.allByRole('button', 'إعادة التفعيل سلمى الغربي')).toHaveLength(1);

    await screen.press('تعطيل كريم الغربي');
    expectArabic(screen, 'تعطيل حساب كريم الغربي؟', 'تبقى حصصه في جدول الأوقات');

    await screen.pressInDialog('تعطيل');
    expectArabic(screen, 'سبب الرفض.');
  });

  it('of an employee without access say so, as the form that adds one does', async () => {
    const screen = await openIn('ar', <DirectoryScreen />, {
      'GET /api/users/staff': () => listOf({ ...account('zohra', 'زهرة'), hasAccess: false }),
      'POST /api/users/staff': () => json(201, { ...account('zied', 'زياد'), hasAccess: false }),
    });
    await screen.press('الموظفون', 'tab');
    expectArabic(screen, 'دون حق الدخول');
    await screen.press('تعطيل زهرة الغربي');
    expectArabic(screen, 'تنتهي العقود الجارية اليوم');
    await screen.pressInDialog('إلغاء');

    await screen.press('إضافة حساب');
    await screen.press('منح حق الدخول إلى كلاسو', 'checkbox');
    expectArabic(screen, 'لن تصل إليه أي رسالة');
  });

  it.each([
    ['الأولياء', 'تعطيل نادية الغربي', 'ولا من متابعة أبنائه'],
    ['الموظفون', 'تعطيل أمل الغربي', 'لن يتمكّن صاحب الحساب من الدخول.'],
  ])('of the tab %s say what closing them changes', async (tab, close, consequence) => {
    const screen = await openIn('ar', <DirectoryScreen />);

    await screen.press(tab, 'tab');
    await screen.press(close);

    expectArabic(screen, consequence);
  });

  it('are opened with a password that is shown once', async () => {
    const screen = await openIn('ar', <DirectoryScreen />, {
      'POST /api/users/teachers': () =>
        json(201, { ...account('zied', 'زياد'), tempPassword: '4821' }),
    });

    await screen.press('إضافة حساب');
    await screen.press('إنشاء');
    expectArabic(screen, 'معلّم جديد', 'أدخل الاسم', 'أدخل اللقب');

    await screen.type('الاسم', 'زياد');
    await screen.type('اللقب', 'الغربي');
    await screen.type('البريد الإلكتروني', 'zied@school.test');
    await screen.press('إنشاء');

    expectArabic(screen, 'تم إنشاء الحساب', 'زياد الغربي', 'كلمة مرور مؤقتة', '4821');
  });
});

describe('the subjects', () => {
  it('are written and corrected in Arabic', async () => {
    const screen = await openIn('ar', <ManageSubjectsScreen />);
    expectArabic(screen, 'الضارب 1,5');

    await screen.press('مادة جديدة');
    await screen.type('الضارب', '');
    await screen.press('إنشاء');
    expectArabic(screen, 'أدخل اسم المادة.', 'أدخل عددًا من 1 إلى 10، مثلًا 1,5.');

    await screen.press('إلغاء');
    await screen.press('تعديل الرياضيات');
    expectArabic(screen, 'تعديل المادة');
  });

  it.each([
    ['أرشفة الرياضيات', 'أرشفة «الرياضيات»؟', 'تُحفظ أعدادها'],
    ['حذف الرسم', 'حذف «الرسم»؟', 'الحذف نهائي'],
  ])('say what goes with «%s»', async (button, question, consequence) => {
    const screen = await openIn('ar', <ManageSubjectsScreen />);

    await screen.press(button);

    expectArabic(screen, question, consequence);
  });
});
