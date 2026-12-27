/** What the school and the families tell each other, in another language. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { ReactElement } from 'react';

import ManageAnnouncementsScreen from '@/app/(app)/manage/announcements';
import ManageAppointmentsScreen from '@/app/(app)/manage/appointments';
import AnnouncementsScreen from '@/app/(app)/messages/announcements';
import ConversationScreen from '@/app/(app)/messages/[id]';
import MessagesScreen from '@/app/(app)/messages/index';
import NewConversationScreen from '@/app/(app)/messages/new';
import NotificationsScreen from '@/app/(app)/notifications';
import ParentAppointmentsScreen from '@/app/(app)/parent/appointments';
import ParentCalendarScreen from '@/app/(app)/parent/calendar';
import type { AuthUser } from '@/lib/auth/types';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { empty, json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT, TEACHER } from '@/lib/test-utils/sessions';
import { appointment, slot, NOW, YESTERDAY } from './support/appointments';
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

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const before = (ms: number) => new Date(NOW - ms).toISOString();

const announcement = (id: string, title: string, change: object = {}) => ({
  id,
  title,
  body: 'في ساحة المدرسة على الساعة الثالثة.',
  audience: 'PARENTS',
  authorId: DIRECTION.id,
  authorName: 'ليلى المنصوري',
  publishAt: before(DAY),
  createdAt: before(DAY),
  updatedAt: before(DAY),
  kind: 'NEWS',
  attachmentUrl: null,
  ...change,
});
const PLANNED = announcement('a2', 'حفل نهاية السنة', { publishAt: '2027-06-01T08:00:00.000Z' });
const CIRCULAR = announcement('a3', 'رزنامة الامتحانات', {
  kind: 'CIRCULAIRE',
  audience: 'TEACHERS',
  attachmentUrl: 'https://files.example/circular.pdf',
});

const NADIA = 'نادية الطرابلسي';
const SAMI = { staffName: 'سامي الغربي' };
const inArabic = { typeName: 'متابعة', parentName: NADIA, studentName: 'لينا الطرابلسي' };
const ASKED = appointment({ ...inArabic, note: 'تخاف من الامتحانات.' }, SAMI);
const MET = appointment({ ...inArabic, id: 'a2', status: 'CONFIRMED' }, { ...SAMI, ...YESTERDAY });

const event = (id: string, type: string, startDate: string, endDate = startDate) => ({
  id,
  title: `الموعد ${id}`,
  type,
  startDate: `${startDate}T00:00:00.000Z`,
  endDate: `${endDate}T00:00:00.000Z`,
  notes: null,
});

const person = (userId: string, firstName: string, role: string, active = true) => ({
  userId,
  firstName,
  lastName: 'الغربي',
  role,
  active,
});
const conversation = (id: string, unreadCount: number, active = true, change: object = {}) => ({
  id,
  createdAt: before(DAY),
  updatedAt: before(DAY),
  unreadCount,
  lastMessage: { id: 'm1', body: 'مرحبا', senderId: 'amel', createdAt: before(DAY) },
  participants: [person(PARENT.id, 'سامي', 'PARENT'), person('amel', 'أمل', 'TEACHER', active)],
  ...change,
});
const contact = (id: string, firstName: string, role: string, about: string[] = []) => ({
  ...person(id, firstName, role),
  id,
  about,
});
const message = (id: string, senderId: string, ago: number) => ({
  id,
  conversationId: 'c1',
  senderId,
  body: `نص ${id}`,
  createdAt: before(ago),
});

const notification = (id: string, ago: number, change: object = {}) => ({
  id: `n${id}`,
  type: 'MESSAGE',
  title: `إعلام ${id}`,
  body: 'نص الإعلام.',
  readAt: null,
  createdAt: before(ago),
  destination: { mobile: '/(app)/parent/payments' },
  ...change,
});

const ROUTES: Routes = {
  'GET /api/announcements': () => listOf(announcement('a1', 'الحفل'), PLANNED, CIRCULAR),
  'GET /api/appointments': () => listOf(ASKED),
  'GET /api/appointments/past': () => listOf(MET),
  'GET /api/appointments/mine': () => json(200, [ASKED, MET]),
  'GET /api/appointments/slots': () =>
    json(200, [slot(SAMI), slot({ id: 's2', staffUserId: 'leila', staffName: 'ليلى المنصوري' })]),
  'GET /api/appointments/types': () => json(200, [{ id: 't1', name: 'متابعة', durationMin: 20 }]),
  'GET /api/students/my-children': () =>
    json(200, [{ id: 'p1', firstName: 'لينا', lastName: 'الطرابلسي', className: 'القسم أ' }]),
  'GET /api/calendar': () =>
    json(200, [
      event('1', 'EVENT', '2026-10-05'),
      event('2', 'VACATION', '2026-12-21', '2027-01-03'),
      event('3', 'HOLIDAY', '2027-01-14'),
      event('4', 'EXAM', '2027-02-08'),
      event('5', 'MEETING', '2027-02-10'),
    ]),
  'GET /api/messaging/conversations': () =>
    listOf(
      conversation('c1', 2),
      conversation('c2', 0, false),
      conversation('c3', 0, true, { lastMessage: undefined }),
    ),
  'GET /api/messaging/conversations/c1': () => json(200, conversation('c1', 0)),
  'GET /api/messaging/conversations/c1/messages': () =>
    json(200, {
      items: [message('1', 'amel', 5 * DAY), message('2', 'amel', DAY), message('3', PARENT.id, 0)],
      hasMore: true,
    }),
  'POST /api/messaging/conversations/c1/read': () => empty(204),
  'GET /api/messaging/contacts': () =>
    listOf(
      contact('leila', 'ليلى', 'SCHOOL_ADMIN'),
      contact('amel', 'أمل', 'TEACHER', ['القسم أ']),
      contact('nadia', 'نادية', 'PARENT', ['لينا الطرابلسي', 'إلياس الطرابلسي']),
    ),
  'GET /api/notifications': () =>
    json(200, {
      items: [
        notification('1', 0),
        notification('2', 5 * MINUTE),
        notification('3', 2 * 60 * MINUTE, { readAt: before(0) }),
        notification('4', 3 * DAY, { destination: null }),
      ],
      total: 40,
      unreadCount: 3,
    }),
};

const openIn = (
  language: string,
  page: ReactElement,
  routes: Routes = {},
  user: AuthUser = DIRECTION,
) => openFor({ language, user }, page, { ...ROUTES, ...routes });

/** The name of the only button that starts with these words. */
function buttonStarting(screen: Screen, words: string): string {
  const names = screen.allByRole('button').map(({ props }) => String(props.accessibilityLabel));
  const [name, ...others] = names.filter((spoken) => spoken.startsWith(words));
  if (!name || others.length > 0) throw new Error(`${words}: ${names.join(' / ')}`);
  return name;
}

function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

beforeEach(() => {
  useFakeClock(NOW);
  visit('/messages/c1', { id: 'c1' });
});
afterEach(backToFrench);

describe.each([
  ['announcements to publish', <ManageAnnouncementsScreen key="1" />, DIRECTION, 'لا توجد إعلانات'],
  ['announcements to read', <AnnouncementsScreen key="2" />, PARENT, 'لا توجد إعلانات'],
  ['appointments of the team', <ManageAppointmentsScreen key="3" />, DIRECTION, 'لا توجد مواعيد'],
  ['appointments of a parent', <ParentAppointmentsScreen key="4" />, PARENT, 'لا توجد مواعيد'],
  ['calendar', <ParentCalendarScreen key="5" />, PARENT, 'لا توجد أحداث'],
  ['conversations', <MessagesScreen key="6" />, PARENT, 'لا توجد محادثات'],
  [
    'people to write to',
    <NewConversationScreen key="7" />,
    DIRECTION,
    'لا يوجد بعد من يمكن مراسلته',
  ],
  ['messages of a conversation', <ConversationScreen key="8" />, PARENT, 'لا توجد رسائل'],
  ['notifications', <NotificationsScreen key="9" />, PARENT, 'لا توجد إشعارات'],
])('the %s, in Arabic', (_name, page, user, whenEmpty) => {
  it('are written in Arabic', async () => {
    expectArabic(await openIn('ar', page, {}, user));
  });

  it('say that there is nothing yet', async () => {
    expectArabic(await openIn('ar', page, withNothing(ROUTES), user), whenEmpty);
  });

  it('say that they did not load, and offer to try again', async () => {
    const screen = await openIn('ar', page, outOfReach(ROUTES), user);

    expectArabic(screen, 'تعذّر تحميل');
    expect(screen.allByRole('button', RETRY_IN_ARABIC).length).toBeGreaterThan(0);
  });
});

const REASON = 'سبب الرفض.';
const REFUSED = () => json(409, { code: 'ANY', message: REASON });

describe('the announcements', () => {
  it('say for whom they are, when they are planned, and what goes with them', async () => {
    const screen = await openIn('ar', <ManageAnnouncementsScreen />);

    expectArabic(screen, '3 إعلانات', 'الأولياء', 'المعلّمون', 'مبرمج ليوم', 'فتح الوثيقة');
    expect(screen.allByRole('link', 'فتح وثيقة «رزنامة الامتحانات»')).toHaveLength(1);
  });

  it('are written with the name of what is missing', async () => {
    const screen = await openIn('ar', <ManageAnnouncementsScreen />, {
      'POST /api/announcements': REFUSED,
    });

    await screen.press('إعلان جديد');
    await screen.press('نشر');
    expectArabic(screen, 'أدخل العنوان', 'أدخل النص', 'موجّه إلى', 'الجميع');

    await screen.type('العنوان', 'الحفل');
    await screen.type('الرسالة', 'غدًا.');
    await screen.press('نشر');
    expectArabic(screen, REASON);
  });

  it('say who is told again once they are corrected, and who is not', async () => {
    const screen = await openIn('ar', <ManageAnnouncementsScreen />);

    await screen.press('تعديل «الحفل»');
    expectArabic(screen, 'تعديل الإعلان', 'ولن يتلقّوا إشعارًا جديدًا');
    await screen.press('إلغاء');
    await screen.press('تعديل «حفل نهاية السنة»');
    expectArabic(screen, 'سيُعلَم المعنيون به يوم');
  });

  it('are deleted after a question', async () => {
    const screen = await openIn('ar', <ManageAnnouncementsScreen />, {
      'DELETE /api/announcements/a1': REFUSED,
    });

    await screen.press('حذف «الحفل»');
    expectArabic(screen, 'حذف «الحفل»؟', 'لن يتمكّن أحد من قراءته بعد الآن');
    await screen.pressInDialog('حذف');
    expectArabic(screen, REASON);
  });
});

describe('the appointments of the team', () => {
  it('are answered by buttons that name the family', async () => {
    const screen = await openIn('ar', <ManageAppointmentsScreen />, {
      'PATCH /api/appointments/a1': REFUSED,
    });
    expectArabic(screen, 'مطلوب', 'بخصوص لينا الطرابلسي', 'مع سامي الغربي');

    await screen.press(`تأكيد: موعد مع ${NADIA}`);
    expectArabic(screen, REASON);

    await screen.press(`إلغاء: موعد مع ${NADIA}`);
    expectArabic(screen, 'إلغاء هذا الموعد؟', 'يمكن لعائلة أخرى حجز الفترة');
    await screen.press('نعم، إلغاء');
    expectArabic(screen, 'لم يُلغَ شيء', REASON);
  });

  it('say afterwards whether the family came', async () => {
    const screen = await openIn('ar', <ManageAppointmentsScreen />);

    await screen.press('السابقة', 'tab');

    expectArabic(screen, 'مؤكَّد');
    expect(screen.allByRole('button', `تمّ: موعد مع ${NADIA}`)).toHaveLength(1);
    expect(screen.allByRole('button', `غياب: موعد مع ${NADIA}`)).toHaveLength(1);
  });

  it('name an account that does not exist any more', async () => {
    const screen = await openIn('ar', <ManageAppointmentsScreen />, {
      'GET /api/appointments': () => listOf({ ...ASKED, parentName: null }),
    });

    expectArabic(screen, 'حساب محذوف');
  });

  it('are not for a parent', async () => {
    const screen = await openIn('ar', <ManageAppointmentsScreen />, {}, PARENT);

    expectArabic(screen, 'مخصّصة لفريق المؤسسة');
  });
});

describe('the appointments of a parent', () => {
  it('are booked with a person, for a reason and about a child', async () => {
    const screen = await openIn(
      'ar',
      <ParentAppointmentsScreen />,
      { 'POST /api/appointments': () => json(201, ASKED) },
      PARENT,
    );
    expectArabic(screen, 'مواعيدي', 'المواعيد السابقة', 'حجز موعد');

    await screen.press('مع من. اختر شخصًا');
    expectArabic(screen, 'معلّم');
    await screen.press('سامي الغربي', 'radio');
    await screen.press(buttonStarting(screen, 'حجز 15:00 – 15:20'));
    expectArabic(screen, 'مع سامي الغربي', 'السبب', 'الطفل المعني', 'يطّلع عليها سامي الغربي');

    await screen.press('السبب. متابعة');
    expectArabic(screen, '20 دق');
    await screen.press('متابعة', 'radio');
    await screen.press('حجز');
    expectArabic(screen, 'حُجز الموعد');
  });

  it('are booked without the list of the children when it did not load', async () => {
    const screen = await openIn(
      'ar',
      <ParentAppointmentsScreen />,
      {
        'GET /api/appointments/slots': () => json(200, [slot(SAMI)]),
        'GET /api/students/my-children': () => json(400, {}),
      },
      PARENT,
    );

    await screen.press(buttonStarting(screen, 'حجز 15:00 – 15:20'));

    expectArabic(screen, 'اذكر اسم الطفل في رسالتك');
  });

  it('say why nothing can be booked yet', async () => {
    const screen = await openIn(
      'ar',
      <ParentAppointmentsScreen />,
      { 'GET /api/appointments/types': () => json(200, []) },
      PARENT,
    );

    expectArabic(screen, 'لم تحدّد المؤسسة بعد أسباب المواعيد');
  });
});

describe('the calendar', () => {
  it('names each kind of date, and counts those that are over', async () => {
    const screen = await openIn('ar', <ParentCalendarScreen />, {}, PARENT);
    expectArabic(screen, 'عطلة', 'يوم عطلة رسمية', 'امتحان', 'اجتماع', 'من 21');

    await screen.press('حدث سابق واحد');

    expectArabic(screen, 'الموعد 1');
  });

  it.each([
    ['en', 'From 21 December 2026 to 3 January 2027', 'Public holiday'],
    ['es', 'Del 21 de diciembre de 2026 al 3 de enero de 2027', 'Festivo'],
  ])('is written in %s too', async (language, days, kind) => {
    const screen = await openIn(language, <ParentCalendarScreen />, {}, PARENT);

    expect(screen.texts()).toEqual(expect.arrayContaining([days, kind]));
  });
});

describe('the conversations', () => {
  it('say what is unread, who has left and what has not begun', async () => {
    const screen = await openIn('ar', <MessagesScreen />, {}, PARENT);

    expectArabic(screen, 'إعلانات المؤسسة', 'حساب لم يعد في المؤسسة', 'لا توجد رسائل بعد');
    expect(screen.allByRole('button', 'محادثة مع أمل الغربي، رسالتان غير مقروءتين')).toHaveLength(
      1,
    );
  });

  it('start with somebody described by their children or their classes', async () => {
    const screen = await openIn('ar', <NewConversationScreen />, {
      'POST /api/messaging/conversations': REFUSED,
    });
    expectArabic(screen, 'الإدارة', 'معلّم، القسم أ', 'وليّ لينا الطرابلسي، إلياس الطرابلسي');

    await screen.press('مراسلة ليلى الغربي، الإدارة');

    expectArabic(screen, REASON);
  });

  it('say on which day each message was written, and why one did not leave', async () => {
    const screen = await openIn(
      'ar',
      <ConversationScreen />,
      { 'POST /api/messaging/messages': REFUSED },
      PARENT,
    );
    expectArabic(screen, 'أمس', 'اليوم', 'الرسائل السابقة');

    await screen.type('كتابة رسالة', 'شكرًا');
    await screen.press('إرسال');

    expectArabic(screen, 'لم تُرسَل الرسالة', REASON);
  });

  it('say that the earlier messages did not come', async () => {
    const messages = ROUTES['GET /api/messaging/conversations/c1/messages']!;
    const screen = await openIn(
      'ar',
      <ConversationScreen />,
      {
        'GET /api/messaging/conversations/c1/messages': (call, nth) =>
          call.query.before ? json(400, {}) : messages(call, nth),
      },
      PARENT,
    );

    await screen.press('الرسائل السابقة');

    expectArabic(screen, 'تعذّر تحميل الرسائل السابقة');
  });

  it('say that nobody would read an answer', async () => {
    const screen = await openIn(
      'ar',
      <ConversationScreen />,
      { 'GET /api/messaging/conversations/c1': () => json(200, conversation('c1', 0, false)) },
      PARENT,
    );

    expectArabic(screen, 'لن يقرأ أحد رسالتك', 'مراسلة شخص آخر');
  });
});

describe('the notifications', () => {
  it('say on which day each one came, and at what time at the school', async () => {
    const screen = await openIn('ar', <NotificationsScreen />, {}, PARENT);

    expectArabic(screen, 'اليوم', 'تحديد الكل كمقروء');
    // Under the day, the hour: half past is half past in every language.
    expect(screen.texts()).toEqual(expect.arrayContaining(['09:00', '08:55', '07:00']));
    expect(buttonStarting(screen, 'غير مقروء. إعلام 1.')).toContain('09:00');
  });

  it.each([
    ['en', 'Today', 'Sunday 20 December'],
    ['es', 'Hoy', 'Domingo, 20 de diciembre'],
  ])('say it in %s too', async (language, today, earlier) => {
    const screen = await openIn(language, <NotificationsScreen />, {}, PARENT);

    expect(screen.texts()).toEqual(expect.arrayContaining([today, earlier, '08:55']));
  });

  it('say that the older ones did not come', async () => {
    const all = ROUTES['GET /api/notifications']!;
    const screen = await openIn(
      'ar',
      <NotificationsScreen />,
      {
        'GET /api/notifications': (call, nth) =>
          call.query.page === '2' ? json(400, {}) : all(call, nth),
      },
      PARENT,
    );

    await screen.press('عرض الأقدم');

    expectArabic(screen, 'تعذّر تحميل الأقدم');
  });
});

it('gives a teacher only the appointments of their own agenda, without their name', async () => {
  const screen = await openIn('ar', <ManageAppointmentsScreen />, {}, TEACHER);

  expectArabic(screen, NADIA);
  expect(screen.texts().join('\n')).not.toContain('سامي الغربي');
});
