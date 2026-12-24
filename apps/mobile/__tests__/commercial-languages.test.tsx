/** The schools of a sales agent, in another language than French. */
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
import { Platform } from 'react-native';

import OrganizationDetailScreen from '@/app/(app)/commercial/[id]';
import CommercialLayout from '@/app/(app)/commercial/_layout';
import CommercialOrgsScreen from '@/app/(app)/commercial/index';
import NewOrganizationScreen from '@/app/(app)/commercial/new';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';
import { anOrganization, SALES_AGENT } from './support/an-organization';
import {
  RETRY_IN_ARABIC,
  backToFrench,
  openFor,
  outOfReach,
  withNothing,
  type Routes,
} from './support/in-language';

/** Named in Arabic, with a code and a link that hold no Latin letter. */
const YASMINE = anOrganization({ id: 'o1', name: 'الياسمين', slug: '2026-1', type: 'MIXED' });
const schoolWith = (state: Parameters<typeof anOrganization>[0]) => ({ ...YASMINE, ...state });

const ROUTES: Routes = {
  'GET /api/commercial/organizations': () =>
    json(200, [
      YASMINE,
      schoolWith({
        id: 'o2',
        status: 'PENDING_ONBOARDING',
        onboardingCompleted: false,
        inviteStatus: 'pending',
        contractsCount: 0,
      }),
      schoolWith({
        id: 'o3',
        status: 'SUSPENDED',
        onboardingCompleted: false,
        inviteStatus: 'expired',
        contractsCount: 2,
      }),
      schoolWith({
        id: 'o4',
        onboardingCompleted: false,
        inviteStatus: null,
        contractsCount: 3,
      }),
    ]),
  'GET /api/commercial/organizations/o1': () => json(200, YASMINE),
};

const openIn = (language: string, page: ReactElement, routes: Routes = {}) =>
  openFor({ language, user: SALES_AGENT }, page, { ...ROUTES, ...routes });

function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

const refuses = (status: number, code: string) => ({
  'POST /api/commercial/organizations': () =>
    json(status, { code, message: 'Le slug est déjà utilisé.' }),
});

const creates = (inviteEmailSent: boolean): Routes => ({
  'POST /api/commercial/organizations': () =>
    json(201, {
      organization: YASMINE,
      invite: { id: 'i1', url: '2026.1/10', expiresAt: '2026-12-30T10:00:00.000Z' },
      inviteEmailSent,
    }),
});

async function sendIn(screen: Screen) {
  await screen.type('اسم المؤسسة', 'الياسمين');
  await screen.type('رمز المؤسسة', 'les-jasmins');
  await screen.type('البريد الإلكتروني', 'amel@jasmins.test');
  await screen.type('الاسم', 'أمل');
  await screen.type('اللقب', 'بن صالح');
  await screen.press('إنشاء المؤسسة');
}

beforeEach(() => visit('/commercial/o1', { id: 'o1' }));
afterEach(async () => {
  jest.restoreAllMocks();
  await backToFrench();
});

describe('the list of the schools in Arabic', () => {
  it('says where each of them stands', async () => {
    const screen = await openIn('ar', <CommercialOrgsScreen />);

    expectArabic(screen, 'مفتوحة', 'لم تُفتح بعد', 'موقوفة', 'عقدان', 'دعوة منتهية الصلاحية');
  });

  it('says that there is nothing yet', async () => {
    const screen = await openIn('ar', <CommercialOrgsScreen />, withNothing(ROUTES));

    expectArabic(screen, 'لا توجد مؤسسات');
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openIn('ar', <CommercialOrgsScreen />, outOfReach(ROUTES));

    expectArabic(screen, 'تعذّر تحميل');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });
});

describe('one school in Arabic', () => {
  it('is described, with where to open its contract', async () => {
    const screen = await openIn('ar', <OrganizationDetailScreen />);

    expectArabic(screen, 'روضة أطفال ومدرسة ابتدائية', 'الإدارة نشطة', 'العقد الموقَّع');
  });

  it('opens its contract from a browser, or says that there is none', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const screen = await openIn('ar', <OrganizationDetailScreen />, {
      'GET /api/commercial/organizations/o1/contract': () =>
        json(404, { code: 'CONTRACT_NOT_FOUND', message: 'Aucun contrat.' }),
    });

    await screen.press('فتح العقد الموقَّع');

    expectArabic(screen, 'تعذّر العثور على هذا العقد');
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openIn('ar', <OrganizationDetailScreen />, outOfReach(ROUTES));

    expectArabic(screen, 'تعذّر تحميل المؤسسة');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });

  it.each([
    ['does not exist', 404, 'ORGANIZATION_NOT_FOUND', 'هذه المؤسسة غير موجودة'],
    ['is not theirs', 403, 'ORGANIZATION_NOT_OWNED', 'يتابع هذه المؤسسة شخص آخر'],
  ])('says that it %s', async (_what, status, code, words) => {
    const screen = await openIn('ar', <OrganizationDetailScreen />, {
      'GET /api/commercial/organizations/o1': () => json(status, { code, message: 'Refusé.' }),
    });

    expectArabic(screen, words);
    expect(screen.allByRole('button')).toHaveLength(0);
  });
});

describe('a new school in Arabic', () => {
  it('says what each field needs', async () => {
    const screen = await openIn('ar', <NewOrganizationScreen />);
    expectArabic(screen);

    await screen.press('إنشاء المؤسسة');

    expectArabic(screen, 'من 3 إلى 63');
  });

  it.each([
    ['is already used', refuses(409, 'SLUG_TAKEN'), 'هذا الرمز مستعمل في مؤسسة أخرى'],
    ['is reserved', refuses(400, 'SLUG_RESERVED'), 'هذا الرمز محجوز لكلاسو'],
  ])('says that its code %s', async (_why, routes, words) => {
    const screen = await openIn('ar', <NewOrganizationScreen />, routes);

    await sendIn(screen);

    expectArabic(screen, words);
  });

  it.each([
    ['has left', true, 'أُرسلت الدعوة إلى amel@jasmins.test'],
    ['did not leave', false, 'لم يُرسَل بريد الدعوة'],
  ])('gives the link when the email %s', async (_what, isSent, words) => {
    const screen = await openIn('ar', <NewOrganizationScreen />, creates(isSent));

    await sendIn(screen);

    expectArabic(screen, 'تم إنشاء المؤسسة', words, '2026.1/10', 'صالح إلى غاية');
  });
});

describe('the headers', () => {
  // The list has none, but an iPhone writes its title next to the arrow that leads back to it.
  it.each([
    ['ar', ['المؤسسات', 'مؤسسة جديدة', 'المؤسسة']],
    ['en', ['Organisations', 'New organisation', 'Organisation']],
    ['es', ['Organizaciones', 'Nueva organización', 'Organización']],
  ])('of the pages are written in the language of the reader (%s)', async (language, titles) => {
    const screen = await openIn(language, <CommercialLayout />);

    expect(screen.texts()).toEqual(titles);
  });
});

it.each([
  ['en', 'Not open yet', 'School code: 2026-1', '2 contracts'],
  ['es', 'Aún sin abrir', 'Código del centro: 2026-1', '2 contratos'],
])('the list is written in %s too', async (language, ...words) => {
  const screen = await openIn(language, <CommercialOrgsScreen />);

  expect(screen.texts()).toEqual(expect.arrayContaining(words));
});
