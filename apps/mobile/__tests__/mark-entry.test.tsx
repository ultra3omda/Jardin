/** Entering the marks of an evaluation on the phone: a mark typed is a mark kept. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { I18nManager, StyleSheet, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import { semantic } from '@klasso/ui-mobile';

import GradeEntryScreen from '@/app/(app)/pedagogy/evaluations/[id]';
import { endSession, openSession } from '@/lib/auth/session';
import { READABLE, contrast, contrastOf } from '@/lib/grades/__tests__/contrast';
import { visit } from '@/lib/test-utils/expo-router-mock';
import {
  empty,
  installFakeApi,
  json,
  networkDown,
  type ApiCall,
  type FakeApi,
} from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const SHEET = 'GET /api/evaluations/e1';
const PUT = 'PUT /api/evaluations/e1/grades';
const removalOf = (pupilId: string) => `DELETE /api/evaluations/e1/grades/${pupilId}`;
const SAVE = 'Enregistrer les notes';

const PUPILS = [
  { id: 'lina', firstName: 'Lina', lastName: 'Ben Ali', leftClass: false },
  { id: 'sarra', firstName: 'Sarra', lastName: 'Karoui', leftClass: false },
  { id: 'adam', firstName: 'Adam', lastName: 'Mansour', leftClass: false },
];

/** What the school has on record. */
let marks: Map<string, number>;

const evaluation = (overrides: object = {}) => ({
  id: 'e1',
  title: 'Dictée 4',
  date: '2026-12-01T00:00:00.000Z',
  maxScore: 20,
  classId: 'c1',
  className: 'CP-A',
  subjectId: 'f',
  subjectName: 'Français',
  subjectEmoji: null,
  gradePeriodId: 't1',
  gradePeriodName: 'Trimestre 1',
  schoolYear: '2026-2027',
  isPeriodClosed: false,
  gradeCount: marks.size,
  ...overrides,
});

const sheet = (overrides: object = {}) => ({
  evaluation: evaluation(),
  grades: [...marks].map(([studentId, score]) => ({ evaluationId: 'e1', studentId, score })),
  pupils: PUPILS,
  canEdit: true,
  ...overrides,
});

interface SentMark {
  studentId: string;
  score: number;
}

function record({ body }: ApiCall): Response {
  const { studentId, score } = body as SentMark;
  marks.set(studentId, score);
  return json(200, { studentId, score });
}

type Handler = (call: ApiCall, nth: number) => Response | Promise<Response>;

function installSheet(routes: Record<string, Handler> = {}): FakeApi {
  const removals = PUPILS.map(({ id }) => [
    removalOf(id),
    () => {
      marks.delete(id);
      return empty(204);
    },
  ]);
  return installFakeApi({
    [SHEET]: () => json(200, sheet()),
    [PUT]: record,
    ...(Object.fromEntries(removals) as Record<string, Handler>),
    ...routes,
  });
}

const openSheet = () =>
  render(
    <WithQueries>
      <GradeEntryScreen />
    </WithQueries>,
  );

const save = async (screen: Screen) => {
  await screen.press(SAVE);
  await screen.settle();
};
const sentMarks = (api: FakeApi) => api.callsTo(PUT).map(({ body }) => body);
const shown = (screen: Screen, pupil: string) => screen.field(`Note de ${pupil}`).props.value;

beforeEach(async () => {
  marks = new Map([
    ['lina', 12],
    ['sarra', 9.5],
    ['adam', 15],
  ]);
  await openSession(sessionOf(TEACHER, 'current'));
  visit('/pedagogy/evaluations/e1', { id: 'e1' });
});
afterEach(() => endSession(null));

describe('a mark that is typed', () => {
  it.each([
    ['1,5', 1.5],
    ['12,5', 12.5],
    ['12.5', 12.5],
    ['١٢٫٥', 12.5],
  ])('is worth what was typed: %s', async (typed, score) => {
    const api = installSheet();
    const screen = await openSheet();

    await screen.type("Note d'Adam Mansour", typed);
    await save(screen);

    expect(sentMarks(api)).toEqual([{ studentId: 'adam', score }]);
    expect(screen.shows('Notes enregistrées')).toBe(true);
  });

  it('leaves alone, without those that did not change', async () => {
    const api = installSheet();
    const screen = await openSheet();
    expect(shown(screen, 'Sarra Karoui')).toBe('9,5');

    await screen.type('Note de Sarra Karoui', '9,50');
    await screen.type('Note de Lina Ben Ali', '13');
    await save(screen);

    expect(sentMarks(api)).toEqual([{ studentId: 'lina', score: 13 }]);
  });

  it('stays with its reason when it is refused, while the next ones are saved', async () => {
    const api = installSheet({
      [PUT]: (call) =>
        (call.body as SentMark).studentId === 'lina'
          ? json(400, { code: 'STUDENT_NOT_IN_CLASS' })
          : record(call),
    });
    const screen = await openSheet();

    await screen.type('Note de Lina Ben Ali', '14');
    await screen.type("Note d'Adam Mansour", '16');
    await save(screen);

    expect(api.callsTo(PUT)).toHaveLength(2);
    expect(marks.get('adam')).toBe(16);
    expect(shown(screen, 'Lina Ben Ali')).toBe('14');
    expect(screen.shows("Non enregistrée. Cet élève n'est pas inscrit dans cette classe.")).toBe(
      true,
    );
    expect(screen.shows('Note non enregistrée : BEN ALI Lina.')).toBe(true);
    expect(screen.shows('Notes enregistrées')).toBe(false);
  });

  it.each<[string, () => Response | Promise<Response>, string]>([
    ['nobody answers', networkDown, 'Connexion au serveur impossible.'],
    [
      'too many requests were sent',
      () => json(429, { message: 'ThrottlerException: Too Many Requests' }),
      'Trop de demandes en peu de temps. Patientez un moment, puis réessayez.',
    ],
  ])('waits with the next ones when %s, and leaves on the next try', async (_, answer, reason) => {
    let isDown = true;
    const api = installSheet({ [PUT]: (call) => (isDown ? answer() : record(call)) });
    const screen = await openSheet();
    await screen.type('Note de Lina Ben Ali', '14');
    await screen.type('Note de Sarra Karoui', '10');
    await screen.type("Note d'Adam Mansour", '16');
    await save(screen);

    expect(api.callsTo(PUT)).toHaveLength(1);
    expect(screen.shows(reason)).toBe(true);
    expect(screen.shows('Notes non enregistrées : BEN ALI Lina, KAROUI Sarra, MANSOUR Adam.')).toBe(
      true,
    );

    isDown = false;
    await save(screen);

    expect(Object.fromEntries(marks)).toEqual({ lina: 14, sarra: 10, adam: 16 });
    expect(screen.shows('Notes enregistrées')).toBe(true);
  });

  it.each([
    ['25', 'la note va de 0 à 20.'],
    [',', 'tapez un nombre, par exemple 12,5.'],
    ['9,125', 'deux chiffres au plus après la virgule.'],
  ])('is not sent when it cannot be a mark: %s', async (typed, reason) => {
    const api = installSheet();
    const screen = await openSheet();

    await screen.type('Note de Lina Ben Ali', typed);
    await screen.type("Note d'Adam Mansour", '16');
    await save(screen);

    expect(sentMarks(api)).toEqual([{ studentId: 'adam', score: 16 }]);
    expect(shown(screen, 'Lina Ben Ali')).toBe(typed);
    expect(screen.shows(`Non enregistrée : ${reason}`)).toBe(true);
    expect(screen.shows('Note non enregistrée : BEN ALI Lina.')).toBe(true);
  });

  it('is still there after leaving the screen without saving', async () => {
    const api = installSheet();
    const first = await openSheet();
    await first.type('Note de Lina Ben Ali', '14');
    first.unmount();

    const screen = await openSheet();
    expect(shown(screen, 'Lina Ben Ali')).toBe('14');
    expect(screen.shows("1 note n'est pas encore enregistrée.")).toBe(true);
    await save(screen);

    expect(sentMarks(api)).toEqual([{ studentId: 'lina', score: 14 }]);
  });

  it('is still there when it is refused after leaving the screen', async () => {
    let refuse: () => void = () => undefined;
    const answer = new Promise<void>((resolve) => (refuse = resolve));
    installSheet({
      [PUT]: () => answer.then(() => json(403, { code: 'NOT_ASSIGNED', message: 'Refusée.' })),
    });
    const first = await openSheet();
    await first.type('Note de Lina Ben Ali', '14');
    await first.press(SAVE);
    first.unmount();
    refuse();

    const screen = await openSheet();
    await screen.settle();

    expect(shown(screen, 'Lina Ben Ali')).toBe('14');
    expect(screen.shows("1 note n'est pas encore enregistrée.")).toBe(true);
  });

  it('is not shown to the next person who signs in on this phone', async () => {
    installSheet();
    const first = await openSheet();
    await first.type('Note de Lina Ben Ali', '14');
    first.unmount();

    await openSession(sessionOf({ ...TEACHER, id: 'user-colleague' }, 'next'));
    const screen = await openSheet();

    expect(shown(screen, 'Lina Ben Ali')).toBe('12');
  });

  it('stays in sight when the term was closed meanwhile', async () => {
    let isPeriodClosed = false;
    installSheet({
      [SHEET]: () =>
        json(200, sheet({ evaluation: evaluation({ isPeriodClosed }), canEdit: !isPeriodClosed })),
      [PUT]: () => json(400, { code: 'PERIOD_CLOSED' }),
    });
    const screen = await openSheet();
    await screen.type('Note de Lina Ben Ali', '14');
    isPeriodClosed = true;

    await save(screen);

    expect(screen.shows('Cette période est clôturée')).toBe(true);
    expect(shown(screen, 'Lina Ben Ali')).toBe('14');
    expect(screen.shows('Non enregistrée. Cette période est clôturée : ses évaluations')).toBe(
      true,
    );
    expect(screen.shows('9,5/20')).toBe(true);
  });

  it('is not wiped by the marks a colleague saved meanwhile', async () => {
    installSheet();
    const screen = await openSheet();
    await screen.type('Note de Lina Ben Ali', '25');
    await screen.type("Note d'Adam Mansour", '16');

    marks.set('sarra', 11);
    await save(screen);

    expect(shown(screen, 'Sarra Karoui')).toBe('11');
    expect(shown(screen, 'Lina Ben Ali')).toBe('25');
  });
});

describe('a mark that is cleared', () => {
  it('is removed once confirmed', async () => {
    const api = installSheet();
    const screen = await openSheet();

    await screen.type('Note de Lina Ben Ali', '');
    await screen.press(SAVE);
    expect(screen.shows('Supprimer 1 note ?')).toBe(true);
    expect(screen.shows('BEN ALI Lina (12/20)')).toBe(true);
    expect(api.callsTo(removalOf('lina'))).toHaveLength(0);
    await screen.press('Supprimer');
    await screen.settle();

    expect(api.callsTo(removalOf('lina'))).toHaveLength(1);
    expect(api.callsTo(PUT)).toHaveLength(0);
    expect(shown(screen, 'Lina Ben Ali')).toBe('');
    expect(screen.shows('Notes enregistrées')).toBe(true);
  });

  it('stays on record as long as it is not confirmed', async () => {
    const api = installSheet();
    const screen = await openSheet();

    await screen.type('Note de Lina Ben Ali', '');
    await screen.press(SAVE);
    await screen.press('Annuler');

    expect(api.callsTo(removalOf('lina'))).toHaveLength(0);
    expect(screen.shows('Notes enregistrées')).toBe(false);
    expect(screen.shows("1 note n'est pas encore enregistrée.")).toBe(true);
  });

  it('is what was asked for when it was already gone', async () => {
    installSheet({
      [removalOf('lina')]: () => {
        marks.delete('lina');
        return json(404, { code: 'GRADE_NOT_FOUND' });
      },
    });
    const screen = await openSheet();

    await screen.type('Note de Lina Ben Ali', '');
    await screen.press(SAVE);
    await screen.press('Supprimer');
    await screen.settle();

    expect(screen.shows('Notes enregistrées')).toBe(true);
  });
});

/** How the box of a mark and what it is out of are placed: « 12 », then « /20 ». */
function placedAs(field: ReactTestInstance): ViewStyle['flexDirection'] {
  let holder = field.parent;
  while (holder && typeof holder.type !== 'string') holder = holder.parent;
  return StyleSheet.flatten(holder?.props.style as ViewStyle).flexDirection;
}

describe('the sheet', () => {
  it.each([
    ['from left to right', false, 'row'],
    ['from right to left', true, 'row-reverse'],
  ])('reads « 12/20 » when the screens run %s', async (_, isRTL, expected) => {
    installSheet();
    const layout = jest.replaceProperty(I18nManager, 'isRTL', isRTL);
    const screen = await openSheet();
    layout.restore();

    expect(placedAs(screen.field('Note de Lina Ben Ali'))).toBe(expected);
  });

  it('says in colours that can be read what is saved, what is not, and why', async () => {
    let isRefused = true;
    installSheet({
      [PUT]: (call) => (isRefused ? json(400, { code: 'PERIOD_CLOSED' }) : record(call)),
    });
    const screen = await openSheet();
    const { placeholderTextColor } = screen.field('Note de Lina Ben Ali').props;
    expect(contrast(placeholderTextColor as string, semantic.card)).toBeGreaterThanOrEqual(READABLE);

    await screen.type('Note de Lina Ben Ali', '14');
    expect(contrastOf(screen, "n'est pas encore enregistrée")).toBeGreaterThanOrEqual(READABLE);
    await save(screen);
    expect(contrastOf(screen, 'Note non enregistrée')).toBeGreaterThanOrEqual(READABLE);
    expect(contrastOf(screen, 'Cette période est clôturée :')).toBeGreaterThanOrEqual(READABLE);

    isRefused = false;
    await save(screen);
    expect(contrastOf(screen, 'Notes enregistrées')).toBeGreaterThanOrEqual(READABLE);
  });

  it('says which evaluation it is, with the pupils who left but have a mark in it', async () => {
    const gone = { id: 'yassine', firstName: 'Yassine', lastName: 'Zouari', leftClass: true };
    marks.set('yassine', 7);
    installSheet({ [SHEET]: () => json(200, sheet({ pupils: [...PUPILS, gone] })) });

    const screen = await openSheet();

    expect(screen.shows('Dictée 4')).toBe(true);
    expect(screen.shows('CP-A · Français · Trimestre 1')).toBe(true);
    expect(screen.shows('Note sur 20 · 4 élèves')).toBe(true);
    expect(shown(screen, 'Yassine Zouari')).toBe('7');
    expect(screen.shows('A quitté la classe')).toBe(true);
  });

  it('never passes for an empty class when it could not be read', async () => {
    let isDown = true;
    installSheet({ [SHEET]: () => (isDown ? json(429, {}) : json(200, sheet())) });
    const screen = await openSheet();
    expect(screen.shows("Impossible de charger l'évaluation.")).toBe(true);
    expect(screen.shows('Aucun élève')).toBe(false);

    isDown = false;
    await screen.press('Réessayer');

    expect(shown(screen, 'Lina Ben Ali')).toBe('12');
  });

  it.each([
    [true, 'Cette période est clôturée'],
    [false, 'Vous pouvez lire ces notes, sans les modifier.'],
  ])('can only be read when it cannot be changed (closed: %s)', async (isPeriodClosed, notice) => {
    installSheet({
      [SHEET]: () =>
        json(200, sheet({ evaluation: evaluation({ isPeriodClosed }), canEdit: false })),
    });

    const screen = await openSheet();

    expect(screen.shows(notice)).toBe(true);
    expect(screen.shows('9,5/20')).toBe(true);
    expect(screen.root.findAll(({ type }) => type === 'TextInput')).toHaveLength(0);
    expect(screen.allByRole('button', SAVE)).toHaveLength(0);
  });
});
