/** The screens of a parent in another language than French: nothing is left behind. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { ReactElement } from 'react';

import BulletinScreen from '@/app/(app)/bulletin/[id]';
import SchoolLifeScreen from '@/app/(app)/life';
import ParentActivitiesScreen from '@/app/(app)/parent/activities';
import ParentAttendanceScreen from '@/app/(app)/parent/attendance';
import ParentCanteenScreen from '@/app/(app)/parent/canteen';
import ParentDisciplineScreen from '@/app/(app)/parent/discipline';
import ParentHealthScreen from '@/app/(app)/parent/health';
import ParentHomeworkScreen from '@/app/(app)/parent/homework';
import ParentObservationsScreen from '@/app/(app)/parent/observations';
import ParentPaymentsScreen from '@/app/(app)/parent/payments';
import ParentScheduleScreen from '@/app/(app)/parent/schedule';
import ParentTransportScreen from '@/app/(app)/parent/transport';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { useFakeClock } from '@/lib/test-utils/render';
import { PARENT } from '@/lib/test-utils/sessions';
import {
  RETRY_IN_ARABIC,
  backToFrench,
  openFor,
  outOfReach,
  pageOf as page,
  withNothing,
  type Routes,
} from './support/in-language';
import { NORTH, seat } from './support/school-bus';

/** Half past ten on Thursday 15 October, at school. */
const NOW = Date.parse('2026-10-15T09:30:00.000Z');
const PHOTO = 'https://assets.klasso.test/a.jpg';

const LINA = {
  id: 'lina',
  firstName: 'لينا',
  lastName: 'الطرابلسي',
  classId: 'c1',
  className: 'السنة الأولى أ',
  classLevel: null,
  photoUrl: null,
};
const ADAM = { ...LINA, id: 'adam', firstName: 'آدم', classId: null, className: null };
const LINA_NAME = 'لينا الطرابلسي';

const homework = (id: string, status: string, dueDate: string, recorded = true) => ({
  id,
  studentId: 'lina',
  studentName: LINA_NAME,
  className: 'السنة الأولى أ',
  subjectName: 'حساب',
  title: 'تمارين الجمع',
  instructions: 'الصفحة 42',
  attachmentUrl: PHOTO,
  dueDate,
  status,
  recorded,
});

const observation = (category: string) => ({
  id: category,
  studentName: LINA_NAME,
  authorName: 'أمل',
  category,
  title: 'أول كلمة',
  content: 'قالت جملة كاملة.',
  observedAt: '2026-10-14T13:30:00.000Z',
  visibleToParent: true,
  media: [
    { id: 'm1', kind: 'PHOTO', url: PHOTO },
    { id: 'm2', kind: 'VIDEO', url: PHOTO },
  ],
  canChange: false,
});

const activity = (category: string, rest: object = {}) => ({
  id: category,
  name: 'زيارة',
  description: null,
  category,
  scheduledAt: null,
  durationMin: 90,
  location: 'الحديقة',
  responsibleName: null,
  classId: 'c1',
  className: 'السنة الأولى أ',
  participantCount: 12,
  report: {
    title: 'زيارة',
    summary: 'يوم جميل.',
    photoUrls: [PHOTO],
    visibleToParent: true,
    generatedAt: '2026-10-14T15:00:00.000Z',
  },
  ...rest,
});

const journal = (mood: string, rest: object = {}) => ({
  id: mood,
  studentId: 'lina',
  studentName: LINA_NAME,
  date: '2026-10-15',
  meals: 'Tout mangé',
  nap: 'Plus de 2 h',
  mood,
  bathroom: 'مرتين',
  activitiesNote: 'رسم',
  generalNote: 'يوم جميل.',
  photoUrl: PHOTO,
  ...rest,
});

const invoice = (status: string) => ({
  id: status,
  title: 'معلوم الدراسة',
  amount: 1450.5,
  currency: 'TND',
  status,
  dueDate: '2026-10-31T00:00:00.000Z',
  createdAt: '',
  updatedAt: '',
});

const MENU = {
  id: 'menu',
  date: '2026-10-15',
  starter: 'حساء',
  main: 'كسكسي',
  dessert: 'غلال',
  vegetarian: 'خضر',
  dishes: [{ id: 'd1', name: 'كسكسي', allergens: ['حليب', 'قمح'] }],
  allergens: ['حليب', 'قمح'],
};

const meal = (status: string, date: string, regime = 'NO_PORK') => ({
  id: status,
  studentId: 'lina',
  date: `${date}T00:00:00.000Z`,
  status,
  studentName: LINA_NAME,
  className: 'السنة الأولى أ',
  regime,
  dietNotes: 'دجاج فقط',
  allergies: [
    { source: 'MEAL_PLAN', text: 'حليب' },
    { source: 'HEALTH_RECORD', text: 'حليب' },
    { source: 'DIETARY_RESTRICTIONS', text: 'سكر' },
  ],
  warnings: [{ dish: 'كسكسي', contains: 'حليب', allergy: 'حليب' }],
});

const TERM = { id: 't1', name: 'الثلاثي الأول', schoolYear: '2026-2027' };

const BUS_LINE = {
  ...NORTH,
  name: 'الخط الشمالي',
  driverName: 'نبيل الغربي',
  vehiclePlate: '000 تونس 0002',
  stops: [{ id: 'market', name: 'ساحة السوق', order: 1, pickupTime: '07:20' }],
};

const SEAT = seat({ studentName: LINA_NAME, routeName: BUS_LINE.name, stopName: 'ساحة السوق' });

const ROUTES: Routes = {
  'GET /api/students/my-children': () => json(200, [LINA, ADAM]),
  'GET /api/homework/my-children': () =>
    page(
      homework('h1', 'PENDING', '2026-10-22'),
      homework('h2', 'SUBMITTED', '2026-10-14'),
      homework('h3', 'LATE', '2026-10-13'),
      homework('h4', 'PENDING', '2026-10-12', false),
    ),
  'GET /api/observations/feed': () =>
    page(
      ...['LANGAGE', 'MOTRICITE', 'SOCIAL', 'AUTONOMIE', 'COGNITIF', 'ARTISTIQUE', 'AUTRE'].map(
        observation,
      ),
    ),
  'GET /api/activities': () =>
    page(
      activity('ART', { scheduledAt: '2026-10-14T13:30:00.000Z' }),
      ...['MUSIC', 'SPORT', 'OUTING', 'OTHER'].map((category) => activity(category)),
    ),
  'GET /api/journal': () =>
    page(
      journal('HAPPY'),
      journal('CALM', { meals: 'La moitié', nap: "N'a pas dormi" }),
      journal('TIRED', { meals: 'Un peu', nap: '1 h 30' }),
      journal('UPSET', { meals: "N'a pas mangé", nap: '30 min' }),
      journal('SICK', { meals: 'نصف الطبق', nap: null }),
    ),
  'GET /api/billing/my-invoices': () =>
    page(...['PENDING', 'PARTIAL', 'PAID', 'OVERDUE', 'CANCELLED'].map(invoice)),
  'GET /api/canteen-menus': () => page(MENU),
  'GET /api/canteen/reservations': () =>
    json(200, [
      meal('RESERVED', '2026-10-15'),
      meal('CANCELLED', '2026-10-16'),
      meal('SERVED', '2026-10-17'),
    ]),
  'POST /api/canteen/reservations': () => json(201, {}),
  'GET /api/transport-assignments': () =>
    page(
      SEAT,
      { ...SEAT, id: 'morning', direction: 'MORNING', stopId: null, stopName: null },
      { ...SEAT, id: 'evening', direction: 'EVENING', routeId: 'stopped' },
    ),
  'GET /api/bus-routes': () =>
    page(BUS_LINE, { ...BUS_LINE, id: 'stopped', status: 'INACTIVE', returnTime: null }),
  'GET /api/classes/c1': () =>
    json(200, {
      id: 'c1',
      name: 'السنة الأولى أ',
      timeSlots: [
        {
          id: 's1',
          dayOfWeek: 1,
          periodStart: '08:00',
          periodEnd: '09:00',
          subject: 'حساب',
          room: '4',
        },
      ],
    }),
  'GET /api/grade-periods': () => page({ ...TERM, startDate: '2026-09-15', endDate: '2026-12-20' }),
  'GET /api/evaluations/my-grades': () =>
    json(200, [
      {
        studentId: 'lina',
        childName: LINA_NAME,
        className: 'السنة الأولى أ',
        period: TERM,
        average: 14.25,
        subjects: [
          { subjectId: 'm', subjectName: 'حساب', coefficient: 1.5, grade: 14.25, outOf: 20 },
          { subjectId: 'l', subjectName: 'لغة', coefficient: 1, grade: null, outOf: 20 },
        ],
      },
    ]),
  'GET /api/attendance/my-children': () =>
    page({
      id: 'a1',
      studentName: LINA_NAME,
      date: '2026-10-15',
      status: 'LATE',
      notes: 'وصلت على العاشرة',
    }),
  'GET /api/discipline': () =>
    page({
      id: 'd1',
      studentName: LINA_NAME,
      type: 'MINOR',
      occurredAt: '2026-10-14T00:00:00.000Z',
      description: 'دفعت زميلا لها',
      sanction: 'تنبيه شفوي',
      status: 'RESOLVED',
    }),
  'GET /api/infirmary-visits': () =>
    page({
      id: 'v1',
      studentName: LINA_NAME,
      visitedAt: '2026-10-15T09:00:00.000Z',
      reason: 'صداع',
      treatment: 'راحة',
      temperature: 38.5,
      outcome: 'SENT_HOME',
    }),
  'GET /api/vaccinations': () =>
    page({
      id: 'x1',
      studentName: LINA_NAME,
      vaccineName: 'الحصبة',
      administeredAt: '2026-10-15T00:00:00.000Z',
      nextDueAt: '2031-10-15T00:00:00.000Z',
      notes: null,
    }),
  'GET /api/health-records': () =>
    page({
      id: 'r1',
      studentName: LINA_NAME,
      bloodType: null,
      allergies: 'الفول السوداني',
      doctorName: 'الدكتور العياري',
      doctorPhone: '+216 70 000 001',
      emergencyContactName: 'أمها',
      emergencyContactPhone: '+216 20 000 002',
      notes: 'تضع نظارات',
    }),
  'GET /api/bulletins/my-children': () =>
    json(200, [
      {
        studentId: 'lina',
        studentName: LINA_NAME,
        className: 'السنة الأولى أ',
        bulletins: [
          {
            gradePeriodId: 't1',
            gradePeriodName: TERM.name,
            schoolYear: TERM.schoolYear,
            className: null,
            generatedAt: '2026-12-07T09:00:00.000Z',
          },
        ],
      },
    ]),
};

const open = (language: string, page: ReactElement, routes = ROUTES) =>
  openFor({ language, user: PARENT }, page, routes);

beforeEach(() => {
  useFakeClock(NOW);
  visit('/bulletin/lina', { id: 'lina' });
});
afterEach(backToFrench);

const SCREENS: [name: string, page: ReactElement][] = [
  ['homework', <ParentHomeworkScreen key="homework" />],
  ['observations', <ParentObservationsScreen key="observations" />],
  ['activities', <ParentActivitiesScreen key="activities" />],
  ['canteen', <ParentCanteenScreen key="canteen" />],
  ['school bus', <ParentTransportScreen key="school bus" />],
  ['timetable', <ParentScheduleScreen key="timetable" />],
  ['payments', <ParentPaymentsScreen key="payments" />],
  ['journal', <SchoolLifeScreen key="journal" />],
  ['marks and report cards', <BulletinScreen key="marks" />],
  ['attendance', <ParentAttendanceScreen key="attendance" />],
  ['incidents', <ParentDisciplineScreen key="incidents" />],
  ['infirmary', <ParentHealthScreen key="infirmary" />],
];

describe('in Arabic, no French word is left', () => {
  it.each(SCREENS)('on the screen of the %s', async (_, page) => {
    const screen = await open('ar', page);

    expect(screen.texts().length).toBeGreaterThan(3);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(SCREENS)('when there is nothing on the screen of the %s', async (_, page) => {
    const screen = await open('ar', page, withNothing(ROUTES));

    expect(screen.texts().length).toBeGreaterThan(1);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(SCREENS)('when the screen of the %s could not be loaded', async (_, page) => {
    const screen = await open('ar', page, outOfReach(ROUTES));

    expect(screen.allByRole('button', RETRY_IN_ARABIC).length).toBeGreaterThan(0);
    expect(latinWordsOn(screen)).toEqual([]);
  });
});

describe('the health of the children, in Arabic', () => {
  const PARTS = ['التلاقيح', 'الملف'];
  const openPart = async (part: string, routes: Routes) => {
    const screen = await open('ar', <ParentHealthScreen />, routes);
    await screen.press(part, 'tab');
    return screen;
  };

  it.each(PARTS)('has no French word left in the part %s', async (part) => {
    const screen = await openPart(part, ROUTES);

    expect(screen.texts().length).toBeGreaterThan(5);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(PARTS)('has none either when there is nothing in the part %s', async (part) => {
    const screen = await openPart(part, withNothing(ROUTES));

    expect(screen.texts().length).toBeGreaterThan(4);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(PARTS)('nor when the part %s could not be loaded', async (part) => {
    const screen = await openPart(part, outOfReach(ROUTES));

    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
    expect(latinWordsOn(screen)).toEqual([]);
  });
});

describe('the words chosen', () => {
  it('are those of a Spanish family', async () => {
    const homework = await open('es', <ParentHomeworkScreen />);
    expect(homework.texts()).toEqual(
      expect.arrayContaining([
        'Por entregar',
        'Entregado',
        'Con retraso',
        'Plazo vencido',
        'Para el jueves, 22 de octubre de 2026',
      ]),
    );

    homework.unmount();

    const canteen = await open('es', <ParentCanteenScreen />);
    expect(canteen.texts()).toEqual(
      expect.arrayContaining(['Lo que el comedor sabe de لينا', 'Reservada', 'Anulada', 'Servida']),
    );
    await canteen.press('Reservar la comida del viernes, 16 de octubre');
    expect(canteen.shows('Comida reservada para el viernes, 16 de octubre.')).toBe(true);
  });

  it('are those of an English family, decimals included', async () => {
    const marks = await open('en', <BulletinScreen />);
    expect(marks.texts()).toEqual(
      expect.arrayContaining(['Overall average', '14.25/20', 'coef. 1.5', 'In progress']),
    );
  });
});
