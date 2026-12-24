/** The first screen of the Klasso team and of a sales agent, in another language than French. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import DashboardScreen from '@/app/(app)/dashboard';
import type { AuthUser } from '@/lib/auth/types';
import { json } from '@/lib/test-utils/fake-api';
import { SALES_AGENT, anOrganization } from './support/an-organization';
import { expectArabic, named, openWithoutSchool, read } from './support/home-in-language';
import {
  RETRY_IN_ARABIC,
  backToFrench,
  listOf,
  outOfReach,
  withNothing,
  type Routes,
} from './support/in-language';

const TEAM: AuthUser = named({ ...SALES_AGENT, id: 'user-klasso', role: 'SUPER_ADMIN' });
const AGENT = named(SALES_AGENT);

const EVENT = {
  id: 'a1',
  action: 'student.updated',
  resource: 'student',
  tenantName: 'مدرسة الياسمين',
  userEmail: null,
  createdAt: '2026-10-15T07:12:00.000Z',
};
const PLATFORM: Routes = {
  'GET /api/admin/overview': () =>
    json(200, {
      tenants: 4,
      users: 1200,
      students: 600,
      pendingDemoRequests: 3,
      activeSubscriptions: 2,
      mrr: '500.5',
      arr: '6006',
      currency: 'TND',
    }),
  'GET /api/admin/audit': () =>
    listOf(
      EVENT,
      { ...EVENT, id: 'a2', action: 'auth.login.success', tenantName: null, userEmail: '1@2.3' },
      { ...EVENT, id: 'a3', action: 'commercial.organization.created', tenantName: null },
    ),
};
const PIPELINE: Routes = {
  'GET /api/commercial/organizations': () =>
    json(200, [
      anOrganization({ id: 'o1', name: 'الياسمين' }),
      anOrganization({ id: 'o2', name: 'الزيتونة', status: 'PENDING_ONBOARDING' }),
    ]),
};

afterEach(backToFrench);

describe('the Klasso team in Arabic', () => {
  it('reads the figures of the platform and what was done last', async () => {
    const screen = await openWithoutSchool('ar', TEAM, <DashboardScreen />, PLATFORM);

    expectArabic(
      screen,
      'مرحبًا، أمل',
      'مرحبًا بك في كلاسو',
      'المؤسسات',
      'المستخدمون',
      'التلاميذ',
      'الاشتراكات النشطة',
      'الإيراد الشهري المتكرر',
      'الإيراد السنوي المتكرر',
      '3 طلبات عرض توضيحي في الانتظار',
      'سجل التدقيق',
      'تعديل ملف تلميذ',
      'مدرسة الياسمين',
      'أكتوبر',
    );
  });

  it('reads that nothing was done', async () => {
    const screen = await openWithoutSchool('ar', TEAM, <DashboardScreen />, withNothing(PLATFORM));

    expectArabic(screen, 'لا توجد أحداث حديثة.');
  });

  it('reads what did not load, and can try again', async () => {
    const screen = await openWithoutSchool('ar', TEAM, <DashboardScreen />, outOfReach(PLATFORM));

    expectArabic(screen, 'تعذّر تحميل مؤشرات المنصّة.', 'تعذّر تحميل سجل التدقيق.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(2);
  });
});

describe('a sales agent in Arabic', () => {
  it('reads where the schools stand, and the ways to them', async () => {
    const screen = await openWithoutSchool('ar', AGENT, <DashboardScreen />, PIPELINE);

    expectArabic(
      screen,
      'مرحبًا، أمل',
      'المؤسسات',
      'لم تُفتح بعد',
      'مفتوحة',
      'العقود',
      'المؤسسات التي سجّلتها، ومديروها وعقودها.',
    );
    expect(screen.allByRole('button', 'المؤسسات')).toHaveLength(1);
    expect(screen.allByRole('button', 'مؤسسة جديدة')).toHaveLength(1);
  });

  it('reads what did not load, and can try again', async () => {
    const screen = await openWithoutSchool('ar', AGENT, <DashboardScreen />, outOfReach(PIPELINE));

    expectArabic(screen, 'تعذّر تحميل المؤسسات.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });
});

it.each<[language: string, who: string, AuthUser, Routes, texts: unknown[]]>([
  [
    'en',
    'the Klasso team',
    TEAM,
    PLATFORM,
    [
      'Hello, أمل',
      'Welcome to Klasso',
      'Active subscriptions',
      'Monthly recurring revenue',
      'TND 6,006.000',
      '3 demo requests waiting',
      'Student changed',
      // Some versions of the calendar write a comma after the day of the week.
      expect.stringMatching(/^Thursday,? 15 October 2026 at 08:12$/),
    ],
  ],
  [
    'es',
    'the Klasso team',
    TEAM,
    PLATFORM,
    [
      'Hola, أمل',
      'Suscripciones activas',
      'Ingresos anuales recurrentes',
      '6006,000 TND',
      '3 solicitudes de demo pendientes',
      'Alumno modificado',
    ],
  ],
  ['en', 'a sales agent', AGENT, PIPELINE, ['Organisations', 'Not open yet', 'Open', 'Contracts']],
  [
    'es',
    'a sales agent',
    AGENT,
    PIPELINE,
    ['Organizaciones', 'Aún sin abrir', 'Abiertas', 'Contratos'],
  ],
])('is written in %s for %s too', async (language, _who, user, routes, texts) => {
  const screen = await openWithoutSchool(language, user, <DashboardScreen />, routes);

  expect(read(screen)).toEqual(expect.arrayContaining(texts));
});
