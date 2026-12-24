import { ScheduleEditorSheet } from '@/components/classes/schedule-editor-sheet';
import type { ClassSummary, TimeSlot } from '@/lib/api/classes';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const CP_A: ClassSummary = { id: 'cp', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' };

const MATHS: TimeSlot = {
  id: 'l1',
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: 'Mathématiques',
  room: 'Salle 3',
  teacher: { id: 't1', firstName: 'Salma', lastName: 'Trabelsi', isActive: true },
};

/** What the API says of the lesson that is in the way of a new one. */
const OTHER_LESSON = {
  className: 'CE1-A',
  subject: 'Sport',
  dayOfWeek: 1,
  periodStart: '10:00',
  periodEnd: '11:00',
  teacherName: null,
  room: 'Salle 3',
};

const teacher = (id: string, firstName: string, lastName: string) => ({
  id,
  firstName,
  lastName,
  email: `${id}@school.test`,
  role: 'TEACHER',
  createdAt: '2026-09-01T08:00:00.000Z',
  deletedAt: null,
});

async function openEditor(routes: Parameters<typeof fakeSchoolApi>[0] = {}, lessons = [MATHS]) {
  const calls = fakeSchoolApi({
    'GET /api/classes/cp': () => ({ ...CP_A, teachers: [], timeSlots: lessons }),
    'GET /api/subjects': () => ({ items: [{ id: 's1', name: 'Français' }], total: 1 }),
    'GET /api/users/teachers': () => ({ items: [teacher('t1', 'Salma', 'Trabelsi')], total: 1 }),
    'POST /api/classes/cp/timeslots': () => MATHS,
    ...routes,
  });
  await open(<ScheduleEditorSheet schoolClass={CP_A} onClose={jest.fn()} />);
  return { sent: () => calls.filter(({ route }) => !route.startsWith('GET')) };
}

async function fillLesson() {
  await type('Début', '10:00');
  await type('Fin', '11:00');
  await press('Matière.');
  await press('Français');
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(close);

describe('Timetable of a class', () => {
  it('says who gives each lesson, and whose account is closed', async () => {
    const left = { id: 't2', firstName: 'Karim', lastName: 'Gharbi', isActive: false };
    await openEditor({}, [
      MATHS,
      { ...MATHS, id: 'l2', dayOfWeek: 6, subject: 'Sport', room: null, teacher: left },
    ]);

    expect(texts()).toContain('Lundi · 08:00–09:00');
    expect(texts()).toContain('Mathématiques · Salma Trabelsi · Salle 3');
    expect(texts()).toContain('Samedi · 08:00–09:00');
    expect(texts()).toContain('Sport · Karim Gharbi (compte désactivé)');
  });

  it('is not said to be empty when it did not load', async () => {
    let isDown = true;
    await openEditor({
      'GET /api/classes/cp': () =>
        isDown ? refuse(503) : { ...CP_A, teachers: [], timeSlots: [MATHS] },
    });
    expect(texts()).toContain("Impossible de charger l'emploi du temps.");
    expect(texts()).not.toContain("Aucun créneau pour l'instant.");

    isDown = false;
    await press('Réessayer');
    expect(texts()).toContain('Lundi · 08:00–09:00');
  });

  it('keeps a lesson that could not be removed, and says why', async () => {
    const { sent } = await openEditor({
      'DELETE /api/classes/timeslots/l1': () =>
        refuse(503, { message: 'Le service est momentanément indisponible.' }),
    });

    await press('Supprimer le créneau Mathématiques');
    expect(sent()).toEqual([]);
    await press('Supprimer');

    expect(texts()).toContain('Lundi · 08:00–09:00');
    expect(buttonNames().filter((name) => name === 'Supprimer')).toEqual([]);
    expect(texts().join('\n')).toMatch(/momentanément indisponible|ne répond pas/);
  });
});

describe('A new lesson', () => {
  it('can be given to a teacher', async () => {
    const { sent } = await openEditor();
    await fillLesson();
    expect(buttonNames()).toContain('Enseignant. Personne pour le moment');
    await press('Enseignant.');
    await press('Salma Trabelsi');
    await press('Ajouter le créneau');

    expect(sent()).toEqual([
      {
        route: 'POST /api/classes/cp/timeslots',
        body: {
          dayOfWeek: 1,
          periodStart: '10:00',
          periodEnd: '11:00',
          subject: 'Français',
          teacherUserId: 't1',
        },
      },
    ]);
  });

  it('can share a room that is taken, once the direction has said so', async () => {
    const message = 'CE1-A occupe déjà Salle 3 le lundi de 10:00 à 11:00.';
    const { sent } = await openEditor({
      'POST /api/classes/cp/timeslots': (_url, body) =>
        (body as { allowRoomConflict?: boolean }).allowRoomConflict
          ? MATHS
          : refuse(409, { code: 'ROOM_ALREADY_USED', conflict: OTHER_LESSON }),
    });
    await fillLesson();
    await type('Salle', 'Salle 3');
    await press('Ajouter le créneau');
    expect(texts()).toContain(message);

    await press('Partager la salle');

    expect(sent().map(({ body }) => body)).toEqual([
      expect.not.objectContaining({ allowRoomConflict: true }),
      expect.objectContaining({ room: 'Salle 3', allowRoomConflict: true }),
    ]);
    expect(texts()).not.toContain(message);
  });

  it('is refused for good when the class or the teacher is already busy', async () => {
    const message = 'CP-A a déjà « Sport » le lundi de 10:00 à 11:00.';
    const conflict = { ...OTHER_LESSON, className: 'CP-A' };
    await openEditor({
      'POST /api/classes/cp/timeslots': () =>
        refuse(409, { code: 'CLASS_ALREADY_HAS_LESSON', conflict }),
    });
    await fillLesson();
    await press('Ajouter le créneau');

    expect(texts()).toContain(message);
    expect(buttonNames()).not.toContain('Partager la salle');
  });

  it('is an activity, in the words of the nursery', async () => {
    signIn('SCHOOL_ADMIN', { type: 'KINDERGARTEN' });
    const { sent } = await openEditor({ 'GET /api/subjects': () => ({ items: [], total: 0 }) });

    await type('Début', '09:00');
    await type('Fin', '09:45');
    await type('Activité', 'Motricité');
    await press('Ajouter le créneau');

    expect(sent()[0]?.body).toMatchObject({ subject: 'Motricité' });
  });

  it.each([
    ['a missing hour', '', '11:00', "Écrivez l'heure ainsi : 14:30"],
    ['an end before the start', '11:00', '10:00', 'Doit être après le début'],
  ])('is not sent with %s', async (_what, start, end, expected) => {
    const { sent } = await openEditor();
    await fillLesson();
    await type('Début', start);
    await type('Fin', end);
    await press('Ajouter le créneau');

    expect(texts()).toContain(expected);
    expect(sent()).toEqual([]);
  });
});
