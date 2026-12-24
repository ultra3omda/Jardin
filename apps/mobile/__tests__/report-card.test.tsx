/** The marks and the report cards of one child, on the phone of a parent. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Linking, Platform } from 'react-native';

import BulletinScreen from '@/app/(app)/bulletin/[id]';
import type { ChildBulletins } from '@/lib/api/bulletins';
import type { ChildGrades } from '@/lib/api/evaluations';
import { endSession, openSession } from '@/lib/auth/session';
import { READABLE, contrastOf } from '@/lib/grades/__tests__/contrast';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, type ApiCall } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

const REPORT_CARDS = 'GET /api/bulletins/my-children';
const PDF = 'GET /api/bulletins/adam-2/t1/pdf';
const DOWNLOAD = "Télécharger le bulletin Trimestre 1 d'Adam Mansour";
const OPEN = "Ouvrir le bulletin Trimestre 1 d'Adam Mansour";
const LINK = 'POST /api/document-links';

const marksOf = (studentId: string, className: string): ChildGrades => ({
  studentId,
  childName: 'Adam Mansour',
  className,
  period: { id: 't2', name: 'Trimestre 2', schoolYear: '2026-2027' },
  subjects: [],
  average: null,
});
const cardsOf = (studentId: string, ...terms: string[]): ChildBulletins => ({
  studentId,
  studentName: 'Adam Mansour',
  className: 'CE1-A',
  bulletins: terms.map((name, i) => ({
    gradePeriodId: `t${i + 1}`,
    gradePeriodName: name,
    schoolYear: '2026-2027',
    className: 'CE1-A',
    generatedAt: '2026-12-07T09:00:00.000Z',
  })),
});

let api: ReturnType<typeof installFakeApi>;

/** Opens the screen of the second of two children who have the same name. */
async function openReportCard(routes: Record<string, (call: ApiCall) => Response> = {}) {
  api = installFakeApi({
    'GET /api/evaluations/my-grades': () =>
      json(200, [marksOf('adam-1', 'CP-A'), marksOf('adam-2', 'CE1-A')]),
    'GET /api/grade-periods': () => json(200, { items: [], total: 0 }),
    [REPORT_CARDS]: () =>
      json(200, [cardsOf('adam-1', 'Semestre 1'), cardsOf('adam-2', 'Trimestre 1')]),
    ...routes,
  });
  visit('/bulletin/adam-2', { id: 'adam-2', name: 'Adam Mansour' });
  await openSession(sessionOf(PARENT, 'current'));
  return render(
    <WithQueries>
      <BulletinScreen />
    </WithQueries>,
  );
}

/** The few browser functions used to save a file. */
function installBrowser() {
  const link = { href: '', download: '', click: jest.fn() };
  Object.assign(globalThis, { document: { createElement: () => link } });
  jest.replaceProperty(Platform, 'OS', 'web');
  jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
  const revoked = jest.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  return { link, revoked };
}

beforeEach(() => {
  useFakeClock(new Date('2026-12-10T09:00:00Z').getTime());
});
afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
  // The links of the test environment are a mock already: it keeps its calls.
  jest.clearAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
});

describe('the marks and report cards of a child', () => {
  it('are those of the child it was opened for, not of their namesake', async () => {
    const screen = await openReportCard();

    expect(screen.shows('CE1-A · Trimestre 2 2026-2027')).toBe(true);
    expect(screen.shows('CP-A')).toBe(false);
    expect(screen.shows('Trimestre 1 (2026-2027)')).toBe(true);
    expect(screen.shows('Semestre 1')).toBe(false);
  });

  it('say nothing of another child once theirs are opened', async () => {
    const screen = await openReportCard({ [LINK]: () => json(429, {}) });
    await screen.press(OPEN);
    expect(screen.allByRole('alert')).toHaveLength(1);

    await screen.run(() => router.setParams({ id: 'adam-1' }));

    expect(screen.shows('Semestre 1 (2026-2027)')).toBe(true);
    expect(screen.allByRole('alert')).toHaveLength(0);
  });

  it('say so while the school has not issued any report card', async () => {
    const screen = await openReportCard({ [REPORT_CARDS]: () => json(200, [cardsOf('adam-2')]) });

    expect(screen.shows('Pas encore disponible.')).toBe(true);
  });

  it('do not pass for missing when the report cards could not be loaded', async () => {
    let isDown = true;
    const screen = await openReportCard({
      [REPORT_CARDS]: () => json(isDown ? 429 : 200, isDown ? {} : [cardsOf('adam-2', 'T1')]),
    });
    expect(screen.shows('Impossible de charger les bulletins.')).toBe(true);
    expect(screen.shows('Pas encore disponible.')).toBe(false);

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.shows('T1 (2026-2027)')).toBe(true);
  });
});

describe('the PDF of a report card, on a phone', () => {
  const url = '/api/bulletins/adam-2/t1/pdf?link=two-minutes';

  it('is shown by the browser, at an address that needs no session', async () => {
    const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const screen = await openReportCard({ [LINK]: () => json(201, { url }) });

    await screen.press(OPEN);

    expect(api.callsTo(LINK)).toMatchObject([{ body: { path: '/api/bulletins/adam-2/t1/pdf' } }]);
    expect(opened.mock.calls).toEqual([[`http://localhost:4000${url}`]]);
    expect(screen.allByRole('alert')).toHaveLength(0);
  });

  it('is explained when the address is refused, or when no browser opens it', async () => {
    const opened = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No Activity found'));
    let isRefused = true;
    const screen = await openReportCard({
      [LINK]: () => (isRefused ? json(429, {}) : json(201, { url })),
    });

    await screen.press(OPEN);
    expect(screen.allByRole('alert')).toHaveLength(1);
    expect(opened).not.toHaveBeenCalled();

    isRefused = false;
    await screen.press(OPEN);
    expect(screen.shows("Cet appareil n'a pas de navigateur pour ouvrir le document.")).toBe(true);
  });
});

describe('the PDF of a report card, in a browser', () => {
  it('is saved under the name of the child, and can still be read after the click', async () => {
    const { link, revoked } = installBrowser();
    const screen = await openReportCard({ [PDF]: () => new Response('%PDF') });

    await screen.press(DOWNLOAD);

    expect(link).toMatchObject({
      href: 'blob:file',
      download: 'bulletin_Adam_Mansour_Trimestre_1_2026-2027.pdf',
    });
    expect(link.click).toHaveBeenCalledTimes(1);
    expect(revoked).not.toHaveBeenCalled();
  });

  it('is explained when it is refused', async () => {
    const { link } = installBrowser();
    const screen = await openReportCard({
      [PDF]: () => json(404, { code: 'BULLETIN_NOT_ISSUED' }),
    });

    await screen.press(DOWNLOAD);

    expect(contrastOf(screen, "Ce bulletin n'est pas encore disponible")).toBeGreaterThanOrEqual(
      READABLE,
    );
    expect(link.click).not.toHaveBeenCalled();
  });
});
