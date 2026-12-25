/** The list of evaluations on the phone: a year of a whole school, page by page. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import EvaluationsListScreen from '@/app/(app)/pedagogy/evaluations/index';
import type { Evaluation } from '@/lib/api/evaluations';
import { endSession, openSession } from '@/lib/auth/session';
import { READABLE, contrastOf } from '@/lib/grades/__tests__/contrast';
import { useMarkDrafts } from '@/lib/grades/mark-drafts';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, type ApiCall, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const LIST = 'GET /api/evaluations';
const PAGE_SIZE = 25;
const OLDER = 'Voir les évaluations précédentes';

const CLASSES = [
  { id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CE1-A', level: 'CE1', schoolYear: '2026-2027' },
  { id: 'c-old', name: 'CP-A', level: 'CP', schoolYear: '2025-2026' },
];
const term = (id: string, name: string, schoolYear: string) => ({
  id,
  name,
  schoolYear,
  startDate: `${schoolYear.slice(0, 4)}-09-15T00:00:00.000Z`,
  endDate: `${schoolYear.slice(0, 4)}-12-15T00:00:00.000Z`,
  isClosed: false,
});
const TERMS = [
  term('t1', 'Trimestre 1', '2026-2027'),
  term('t2', 'Trimestre 2', '2026-2027'),
  term('t-old', 'Trimestre 1', '2025-2026'),
];

const test = (id: string, overrides: Partial<Evaluation> = {}): Evaluation => ({
  id,
  title: `Contrôle ${id}`,
  date: '2026-12-01T00:00:00.000Z',
  maxScore: 20,
  classId: 'c1',
  className: 'CP-A',
  subjectId: 'archived',
  subjectName: 'Dessin',
  gradePeriodId: 't1',
  gradePeriodName: 'Trimestre 1',
  schoolYear: '2026-2027',
  isPeriodClosed: false,
  gradeCount: 0,
  ...overrides,
});

function installList(evaluations: Evaluation[], answer?: (call: ApiCall) => Response | undefined) {
  return installFakeApi({
    [LIST]: (call) => {
      const page = Number(call.query.page ?? 1);
      const items = evaluations.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      const total = evaluations.length;
      return answer?.(call) ?? json(200, { items, total, page, pageSize: PAGE_SIZE });
    },
    'GET /api/classes': () => json(200, { items: CLASSES, total: CLASSES.length }),
    'GET /api/grade-periods': () => json(200, { items: TERMS, total: TERMS.length }),
  });
}

const openList = () =>
  render(
    <WithQueries>
      <EvaluationsListScreen />
    </WithQueries>,
  );
const asked = (api: FakeApi) => api.callsTo(LIST).map(({ query }) => query);
const cards = (screen: Screen) =>
  screen.texts().filter((text) => text.startsWith('Contrôle ')).length;

beforeEach(async () => {
  useFakeClock(new Date('2026-12-10T09:00:00Z').getTime());
  await openSession(sessionOf(TEACHER, 'current'));
  visit('/pedagogy/evaluations');
});
afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

describe('the list of evaluations', () => {
  it('names each one by itself, whatever became of its subject or its class', async () => {
    const api = installList([test('1', { gradeCount: 3 })]);
    const screen = await openList();

    expect(screen.shows('CP-A · Dessin · sur 20')).toBe(true);
    expect(screen.shows('Trimestre 1 · 01/12/2026 · 3 notes')).toBe(true);
    expect(api.calls.map(({ path }) => path)).not.toContain('/api/subjects');

    await screen.press('Saisir les notes de « Contrôle 1 », CP-A');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/pedagogy/evaluations/[id]',
      params: { id: '1' },
    });
  });

  it('is loaded and drawn little by little', async () => {
    const year = Array.from({ length: 60 }, (_, i) => test(String(i + 1)));
    const api = installList(year);
    const screen = await openList();
    expect(asked(api)).toEqual([{ page: '1' }]);
    expect(screen.shows('60 évaluations')).toBe(true);
    expect(cards(screen)).toBeGreaterThan(0);
    expect(cards(screen)).toBeLessThan(PAGE_SIZE);

    await screen.press(OLDER);
    await screen.press(OLDER);

    expect(asked(api)).toEqual([{ page: '1' }, { page: '2' }, { page: '3' }]);
    expect(screen.allByRole('button', OLDER)).toHaveLength(0);
  });

  it('can be narrowed to a class, then to a term of the year of that class', async () => {
    const api = installList([test('1')]);
    const screen = await openList();

    await screen.press('Période. Toutes');
    await screen.press('Trimestre 2', 'radio');
    await screen.press('Classe. Toutes');
    await screen.press('CP-A (2025-2026)', 'radio');
    expect(asked(api).at(-1)).toEqual({ page: '1', classId: 'c-old' });

    await screen.press('Période. Toutes');
    expect(screen.allByRole('radio', 'Trimestre 2')).toHaveLength(0);
    await screen.press('Trimestre 1 (2025-2026)', 'radio');
    expect(asked(api).at(-1)).toEqual({ page: '1', classId: 'c-old', gradePeriodId: 't-old' });
  });

  it('never passes for an empty list when it could not be loaded', async () => {
    let isDown = true;
    installList([test('1')], () => (isDown ? json(429, {}) : undefined));
    const screen = await openList();
    expect(screen.shows('Impossible de charger les évaluations.')).toBe(true);
    expect(screen.shows('Aucune évaluation')).toBe(false);

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.shows('Contrôle 1')).toBe(true);
  });

  it('keeps what is loaded when the next page is not', async () => {
    const year = Array.from({ length: 30 }, (_, i) => test(String(i + 1)));
    let isDown = true;
    installList(year, ({ query }) => (isDown && query.page === '2' ? json(429, {}) : undefined));
    const screen = await openList();

    await screen.press(OLDER);
    expect(screen.shows('Contrôle 1')).toBe(true);
    expect(contrastOf(screen, "La suite n'a pas pu être chargée.")).toBeGreaterThanOrEqual(
      READABLE,
    );

    isDown = false;
    await screen.press(OLDER);
    expect(screen.shows("La suite n'a pas pu être chargée.")).toBe(false);
    expect(screen.allByRole('button', OLDER)).toHaveLength(0);
  });

  it('only offers to read the marks of a closed term', async () => {
    installList([test('1', { isPeriodClosed: true })]);
    const screen = await openList();

    expect(screen.shows('Trimestre 1 (clôturé)')).toBe(true);
    expect(screen.allByRole('button', 'Voir les notes de « Contrôle 1 », CP-A')).toHaveLength(1);
  });

  it('points at the evaluation left with marks that are not saved', async () => {
    installList([test('1'), test('2')]);
    const screen = await openList();
    expect(screen.shows('Notes non enregistrées')).toBe(false);

    await screen.run(() => useMarkDrafts.getState().type('2', 'lina', '14'));

    expect(screen.texts().filter((text) => text === 'Notes non enregistrées')).toHaveLength(1);
    expect(contrastOf(screen, 'Notes non enregistrées')).toBeGreaterThanOrEqual(READABLE);
  });
});
