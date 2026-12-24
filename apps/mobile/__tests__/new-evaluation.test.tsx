/** Creating an evaluation on the phone: in the right term, on the right day. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import NewEvaluationScreen from '@/app/(app)/pedagogy/evaluations/new';
import { endSession, openSession } from '@/lib/auth/session';
import { READABLE, contrastOf } from '@/lib/grades/__tests__/contrast';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { installFakeApi, json, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const CREATE = 'POST /api/evaluations';
const CP_A = { id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' };
const CP_A_BEFORE = { id: 'c-old', name: 'CP-A', level: 'CP', schoolYear: '2025-2026' };

function term(id: string, name: string, startDate: string, endDate: string, isClosed = false) {
  const schoolYear = id.endsWith('-old') ? '2025-2026' : '2026-2027';
  return { id, name, schoolYear, startDate, endDate, isClosed };
}
const TERMS = [
  term('t1', 'Trimestre 1', '2026-09-15T00:00:00.000Z', '2026-12-05T00:00:00.000Z'),
  term('t2', 'Trimestre 2', '2026-12-06T00:00:00.000Z', '2027-03-15T00:00:00.000Z'),
  term('t3', 'Trimestre 3', '2027-03-16T00:00:00.000Z', '2027-06-30T00:00:00.000Z'),
  term('t3-old', 'Trimestre 3', '2026-03-16T00:00:00.000Z', '2026-06-30T00:00:00.000Z'),
];

type Handler = () => Response;

function installForm(classes = [CP_A, CP_A_BEFORE], routes: Record<string, Handler> = {}): FakeApi {
  const list = (items: unknown[]) => () => json(200, { items, total: items.length });
  return installFakeApi({
    'GET /api/classes': list(classes),
    'GET /api/subjects': list([{ id: 'f', name: 'Français', emoji: null, coefficient: 2 }]),
    'GET /api/grade-periods': list(TERMS),
    [CREATE]: () => json(201, { id: 'e9' }),
    ...routes,
  });
}

const openForm = () =>
  render(
    <WithQueries>
      <NewEvaluationScreen />
    </WithQueries>,
  );
const choose = async (screen: Screen, field: string, choice: string) => {
  await screen.press(field);
  await screen.press(choice, 'radio');
};

beforeEach(async () => {
  // Half past midnight on the 10th in Tunis, still the 9th by the clock of the server.
  useFakeClock(new Date('2026-12-09T23:30:00Z').getTime());
  await openSession(sessionOf(TEACHER, 'current'));
  visit('/pedagogy/evaluations/new');
});
afterEach(async () => {
  await endSession(null);
  jest.useRealTimers();
});

describe('a new evaluation', () => {
  it('goes in the term that runs, dated today at the school', async () => {
    const api = installForm();
    const screen = await openForm();

    await choose(screen, 'Classe. Choisir une classe…', 'CP-A');
    await choose(screen, 'Matière. Choisir une matière…', 'Français');
    await screen.type('Titre', 'Dictée 4');
    await screen.type('Barème (note max)', '12,5');
    await screen.press('Créer');

    expect(api.callsTo(CREATE).map(({ body }) => body)).toEqual([
      {
        classId: 'c1',
        subjectId: 'f',
        gradePeriodId: 't2',
        title: 'Dictée 4',
        date: '2026-12-10',
        maxScore: 12.5,
      },
    ]);
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/(app)/pedagogy/evaluations/[id]',
      params: { id: 'e9' },
    });
  });

  it('can only go in an open term of the year of its class', async () => {
    installForm();
    const screen = await openForm();
    expect(screen.allByRole('button', "Période. Choisissez d'abord la classe")).toHaveLength(1);

    await choose(screen, 'Classe. Choisir une classe…', 'CP-A (2025-2026)');
    await screen.press('Période. Trimestre 3 (2025-2026)');

    expect(screen.allByRole('radio', 'Trimestre 3 (2025-2026)')).toHaveLength(1);
    expect(screen.allByRole('radio', 'Trimestre 1')).toHaveLength(0);
  });

  it('goes in the next term once the one that runs is closed', async () => {
    const isClosed = true;
    const terms = TERMS.map((each) => (each.id === 't2' ? { ...each, isClosed } : each));
    installForm([CP_A], {
      'GET /api/grade-periods': () => json(200, { items: terms, total: terms.length }),
    });

    const screen = await openForm();

    expect(screen.allByRole('button', 'Classe. CP-A')).toHaveLength(1);
    expect(screen.allByRole('button', 'Période. Trimestre 3')).toHaveLength(1);
    await screen.press('Période. Trimestre 3');
    expect(screen.allByRole('radio', 'Trimestre 3')).toHaveLength(1);
    expect(screen.allByRole('radio', 'Trimestre 2')).toHaveLength(0);
  });

  it('warns about a date outside the term, without forbidding it', async () => {
    installForm([CP_A]);
    const screen = await openForm();
    expect(screen.shows('en dehors de la période')).toBe(false);

    await screen.type('Date', '2026-11-20');

    expect(screen.shows('Cette date est en dehors de la période (06/12/2026 – 15/03/2027).')).toBe(
      true,
    );
  });

  it('says what is missing or wrong instead of sending it', async () => {
    const api = installForm();
    const screen = await openForm();

    await screen.type('Date', '2026-02-31');
    await screen.type('Barème (note max)', '0');
    await screen.press('Créer');

    expect(api.callsTo(CREATE)).toHaveLength(0);
    for (const problem of [
      'Classe requise',
      'Matière requise',
      'Période requise',
      'Titre requis',
      "Ce jour n'existe pas.",
      'Le barème va de 0,01 à 1000.',
    ]) {
      expect(screen.shows(problem)).toBe(true);
    }
  });

  it('tells how to write a date typed the French way, as the other forms do', async () => {
    installForm();
    const screen = await openForm();

    await screen.type('Date', '21/12/2026');
    await screen.press('Créer');

    expect(screen.shows('Écrivez la date ainsi : 2026-10-15')).toBe(true);
    expect(screen.shows("Ce jour n'existe pas")).toBe(false);
  });

  it('never says that a school has no class when they could not be loaded', async () => {
    let isDown = true;
    installForm([CP_A], {
      'GET /api/classes': () =>
        isDown ? json(429, {}) : json(200, { items: [CP_A, CP_A_BEFORE], total: 2 }),
    });
    const screen = await openForm();
    expect(screen.shows('Impossible de charger les classes, les matières et les périodes.')).toBe(
      true,
    );
    expect(screen.shows('Aucune classe')).toBe(false);

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.allByRole('button', 'Classe. Choisir une classe…')).toHaveLength(1);
  });

  it('stays on screen with the reason when it is refused', async () => {
    installForm([CP_A], {
      [CREATE]: () => json(400, { code: 'PERIOD_CLOSED', message: 'Cette période est clôturée.' }),
    });
    const screen = await openForm();
    await choose(screen, 'Matière. Choisir une matière…', 'Français');
    await screen.type('Titre', 'Dictée 4');

    await screen.press('Créer');

    expect(contrastOf(screen, 'Cette période est clôturée.')).toBeGreaterThanOrEqual(READABLE);
    expect(screen.field('Titre').props.value).toBe('Dictée 4');
    expect(router.replace).not.toHaveBeenCalled();
  });
});
