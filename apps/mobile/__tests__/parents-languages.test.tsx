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
import ParentCanteenScreen from '@/app/(app)/parent/canteen';
import ParentHomeworkScreen from '@/app/(app)/parent/homework';
import ParentObservationsScreen from '@/app/(app)/parent/observations';
import ParentPaymentsScreen from '@/app/(app)/parent/payments';
import ParentScheduleScreen from '@/app/(app)/parent/schedule';
import { TranslatedUi } from '@/components/ui/translated-ui';
import { endSession, openSession } from '@/lib/auth/session';
import i18n from '@/lib/i18n';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { PARENT, SCHOOL, sessionOf } from '@/lib/test-utils/sessions';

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

const page = (...items: object[]) => json(200, { items, total: items.length + 1 });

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

const ROUTES = {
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

type Routes = Parameters<typeof installFakeApi>[0];

async function open(language: string, page: ReactElement, routes: Routes = {}): Promise<Screen> {
  installFakeApi({ ...ROUTES, ...routes });
  await i18n.changeLanguage(language);
  await openSession({
    ...sessionOf(PARENT, 'current'),
    tenant: { ...SCHOOL, name: 'مدرسة الياسمين' },
  });
  return render(
    <WithQueries>
      <TranslatedUi>{page}</TranslatedUi>
    </WithQueries>,
  );
}

beforeEach(() => {
  useFakeClock(NOW);
  visit('/bulletin/lina', { id: 'lina' });
});
afterEach(async () => {
  await endSession(null);
  await i18n.changeLanguage('fr');
  jest.useRealTimers();
});

const SCREENS: [name: string, page: ReactElement][] = [
  ['homework', <ParentHomeworkScreen key="homework" />],
  ['observations', <ParentObservationsScreen key="observations" />],
  ['activities', <ParentActivitiesScreen key="activities" />],
  ['canteen', <ParentCanteenScreen key="canteen" />],
  ['timetable', <ParentScheduleScreen key="timetable" />],
  ['payments', <ParentPaymentsScreen key="payments" />],
  ['journal', <SchoolLifeScreen key="journal" />],
  ['marks and report cards', <BulletinScreen key="marks" />],
];

describe('in Arabic, no French word is left', () => {
  it.each(SCREENS)('on the screen of the %s', async (_, page) => {
    const screen = await open('ar', page);

    expect(screen.texts().length).toBeGreaterThan(3);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(SCREENS)('when there is nothing on the screen of the %s', async (_, page) => {
    const nothing = Object.fromEntries(
      Object.entries(ROUTES).map(([route, answer]) => [
        route,
        async () => {
          const usual = (await answer().json()) as unknown;
          return json(200, Array.isArray(usual) ? [] : { items: [], total: 0 });
        },
      ]),
    );
    const screen = await open('ar', page, nothing);

    expect(screen.texts().length).toBeGreaterThan(1);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each(SCREENS)('when the screen of the %s could not be loaded', async (_, page) => {
    const down = Object.fromEntries(
      Object.keys(ROUTES).map((route) => [route, () => json(400, {})]),
    );
    const screen = await open('ar', page, down);

    expect(screen.allByRole('button', 'إعادة المحاولة').length).toBeGreaterThan(0);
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
