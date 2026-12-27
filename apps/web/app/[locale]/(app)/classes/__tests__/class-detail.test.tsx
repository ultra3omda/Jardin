import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { SchoolClass } from '@/lib/api/classes';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';
import { ClassDetail } from '../[id]/class-detail';
import { aClassPage, aLesson, anAssignment, RIM, SAMI } from './a-class';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const SUBJECTS = [
  { id: 's1', name: 'Mathématiques', code: null, emoji: '🔢', coefficient: 2, levels: [' cp '] },
  { id: 's2', name: 'Français', code: null, emoji: null, coefficient: 2, levels: [] },
  { id: 's3', name: 'Physique', code: null, emoji: null, coefficient: 1, levels: ['CM2'] },
];
const PUPILS = [{ id: 'p1', firstName: 'Lina', lastName: 'Ben Ali' }];
/** The lesson that is in the way of a new one, as the API describes it. */
const OTHER_LESSON = {
  className: 'CP-B',
  subject: 'Français',
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  teacherName: 'Rim Gharbi',
  room: 'Gymnase',
};

function school(
  schoolClass: SchoolClass,
  routes: Record<string, (r: SentRequest) => unknown> = {},
) {
  return fakeSchoolRoutes({
    'GET /api/classes/c1': () => schoolClass,
    'GET /api/students': () => ({ items: PUPILS, total: 1, page: 1, pageSize: 100 }),
    'GET /api/teachers': () => ({ items: [{ ...RIM, deletedAt: null }], total: 1 }),
    'GET /api/subjects': () => ({ items: SUBJECTS, total: SUBJECTS.length }),
    ...routes,
  });
}

async function openPage() {
  const user = userEvent.setup();
  render(<ClassDetail id="c1" />, { wrapper: frenchTab() });
  await screen.findByRole('heading', { level: 1 });
  return user;
}

const written = (sent: SentRequest[]) => sent.filter((request) => request.method !== 'GET');
const toasts = () => useToastStore.getState().toasts.map((toast) => toast.message);
const optionsOf = (label: RegExp) =>
  within(screen.getByLabelText(label))
    .getAllByRole('option')
    .map((option) => option.textContent);

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
  signIn('SCHOOL_ADMIN');
});
afterEach(closeSchool);

describe('Timetable of a class', () => {
  it('shows every lesson, at any time and on Saturday', async () => {
    school(
      aClassPage({
        timeSlots: [
          aLesson({ periodStart: '08:15', periodEnd: '09:05' }),
          aLesson({
            id: 'l2',
            dayOfWeek: 6,
            subject: 'Français',
            periodStart: '19:30',
            periodEnd: '20:15',
          }),
        ],
      }),
    );
    await openPage();

    const grid = await screen.findByRole('table', { name: 'Emploi du temps' });
    expect(within(grid).getByText('Mathématiques')).toBeInTheDocument();
    expect(within(grid).getByText('Français')).toBeInTheDocument();
    expect(within(grid).getByRole('columnheader', { name: 'Samedi' })).toBeInTheDocument();
  });

  it('asks before removing a lesson, with the keyboard too', async () => {
    const sent = school(aClassPage({ timeSlots: [aLesson()] }), {
      'DELETE /api/classes/timeslots/l1': () => null,
    });
    const user = await openPage();

    const remove = screen.getByRole('button', { name: 'Supprimer : Mathématiques, lundi 08:00' });
    expect(remove).toBeVisible();
    remove.focus();
    await user.keyboard('{Enter}');
    expect(written(sent)).toEqual([]);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() =>
      expect(written(sent).map((r) => r.path)).toEqual(['/api/classes/timeslots/l1']),
    );
  });

  it('says why a lesson or a teacher could not be removed', async () => {
    school(aClassPage({ timeSlots: [aLesson()], teachers: [anAssignment()] }), {
      'DELETE /api/classes/timeslots/l1': () => refuseWith(404, 'SLOT_NOT_FOUND'),
      'DELETE /api/classes/teachers/a1': () => refuseWith(404, 'ASSIGNMENT_NOT_FOUND'),
    });
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: /Supprimer : Mathématiques/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(toasts()).toContain("Ce créneau n'existe plus."));

    await user.click(await inMenu(user, 'Retirer', 'Rim Gharbi'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Retirer' }));
    await waitFor(() => expect(toasts()).toContain("Cette affectation n'existe plus."));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says with which lesson a new one collides, and keeps what was typed', async () => {
    school(aClassPage(), {
      'POST /api/classes/c1/timeslots': () =>
        refuseWith(409, 'TEACHER_ALREADY_TEACHING', { conflict: OTHER_LESSON }),
    });
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: 'Ajouter un cours' }));
    await user.selectOptions(await screen.findByLabelText(/Matière/), 'Mathématiques');
    await user.selectOptions(screen.getByLabelText('Enseignant'), RIM.id);
    await user.click(screen.getByRole('button', { name: 'Ajouter le cours' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rim Gharbi enseigne déjà « Français » à CP-B le lundi de 08:00 à 09:00.',
    );
    expect(screen.getByLabelText(/Matière/)).toHaveValue('Mathématiques');
    expect(screen.queryByRole('button', { name: /quand même/ })).not.toBeInTheDocument();
  });

  it('lets two classes share a room, once the direction has said so', async () => {
    const sent = school(aClassPage(), {
      'POST /api/classes/c1/timeslots': ({ body }) =>
        (body as { allowRoomConflict?: boolean }).allowRoomConflict
          ? aLesson()
          : refuseWith(409, 'ROOM_ALREADY_USED', { conflict: OTHER_LESSON }),
    });
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: 'Ajouter un cours' }));
    await user.selectOptions(await screen.findByLabelText(/Matière/), 'Français');
    await user.type(screen.getByLabelText('Salle'), 'Gymnase');
    await user.click(screen.getByRole('button', { name: 'Ajouter le cours' }));
    await user.click(await screen.findByRole('button', { name: 'Partager la salle' }));

    await waitFor(() => expect(screen.queryByLabelText('Salle')).not.toBeInTheDocument());
    const lesson = {
      dayOfWeek: 1,
      periodStart: '08:00',
      periodEnd: '09:00',
      subject: 'Français',
      room: 'Gymnase',
    };
    expect(written(sent).map((r) => r.body)).toEqual([
      lesson,
      { ...lesson, allowRoomConflict: true },
    ]);
  });

  it('refuses hours that end before they begin', async () => {
    const sent = school(aClassPage());
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: 'Ajouter un cours' }));
    await user.selectOptions(await screen.findByLabelText(/Matière/), 'Français');
    await user.clear(screen.getByLabelText(/Fin/));
    await user.type(screen.getByLabelText(/Fin/), '07:30');
    await user.click(screen.getByRole('button', { name: 'Ajouter le cours' }));

    expect(screen.getByLabelText(/Fin/)).toHaveAccessibleDescription(/après le début/);
    expect(written(sent)).toEqual([]);
  });

  it('tells the direction which lessons have lost their teacher', async () => {
    school(
      aClassPage({
        timeSlots: [aLesson({ teacherUserId: SAMI.id, teacher: SAMI })],
        teachers: [anAssignment({ teacherUserId: SAMI.id, teacher: SAMI })],
      }),
    );
    await openPage();

    expect(screen.getByRole('table')).toHaveTextContent('À réattribuer');
    expect(screen.getByRole('table')).not.toHaveTextContent('Gharbi');
    expect(screen.getByText('Compte désactivé')).toBeInTheDocument();
  });
});

describe('Teachers of a class', () => {
  it('gives a nursery group to an educator without any subject', async () => {
    const sent = school(aClassPage({ name: 'Papillons', level: '4 ans' }), {
      'GET /api/subjects': () => ({ items: [], total: 0 }),
      'POST /api/classes/c1/teachers': () => anAssignment({ subject: 'Éducatrice du groupe' }),
    });
    inSchoolOf('KINDERGARTEN');
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: 'Ajouter un animateur' }));
    await user.selectOptions(await screen.findByLabelText('Animateur'), RIM.id);
    expect(screen.queryByLabelText(/Matière/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ajouter' }));

    await waitFor(() =>
      expect(written(sent).map((r) => r.body)).toEqual([
        { teacherUserId: RIM.id, isMainTeacher: false },
      ]),
    );
  });

  it('offers the subjects of the level, however it is written, or all of them at once', async () => {
    const sent = school(aClassPage(), {
      'POST /api/classes/c1/teachers': () => anAssignment({ subject: 'Enseignant principal' }),
    });
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: 'Ajouter un enseignant' }));
    await screen.findByRole('option', { name: /Mathématiques/ });
    expect(optionsOf(/Matière/)).toEqual(['Toutes les matières', '🔢 Mathématiques', 'Français']);
    await user.selectOptions(screen.getByLabelText('Enseignant'), RIM.id);
    await user.click(screen.getByRole('button', { name: 'Ajouter' }));

    await waitFor(() =>
      expect(written(sent).map((r) => r.body)).toEqual([
        { teacherUserId: RIM.id, isMainTeacher: false },
      ]),
    );
  });

  it('leads to the subjects of the school when it has none yet', async () => {
    school(aClassPage(), { 'GET /api/subjects': () => ({ items: [], total: 0 }) });
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: 'Ajouter un cours' }));

    expect(await screen.findByRole('link', { name: /matières de l'école/ })).toHaveAttribute(
      'href',
      '/settings/subjects',
    );
  });

  it('is the business of the direction only', async () => {
    signIn('TEACHER');
    const sent = school(aClassPage({ timeSlots: [aLesson()], teachers: [anAssignment()] }));
    await openPage();

    expect(screen.queryByRole('button', { name: /Ajouter|Supprimer|Retirer/ })).toBeNull();
    expect(sent.map((r) => r.path)).not.toContain('/api/teachers');
  });
});

describe('Page of a class', () => {
  it('lists its pupils', async () => {
    const sent = school(aClassPage());
    await openPage();

    expect(await screen.findByRole('link', { name: 'Lina Ben Ali' })).toHaveAttribute(
      'href',
      '/students/p1',
    );
    expect(sent.find((r) => r.path === '/api/students')?.query.get('classId')).toBe('c1');
  });

  it('does not call a class empty when its pupils could not be read', async () => {
    school(aClassPage(), { 'GET /api/students': () => refuseWith(429, 'TOO_MANY_REQUESTS') });
    await openPage();

    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.queryByText(/Aucun élève/)).not.toBeInTheDocument();
  });

  it('offers to try again when the class could not be read', async () => {
    let answers = 0;
    school(aClassPage(), {
      'GET /api/classes/c1': () => (answers++ === 0 ? refuseWith(503, 'DOWN') : aClassPage()),
    });
    const user = userEvent.setup();
    render(<ClassDetail id="c1" />, { wrapper: frenchTab() });

    await user.click(await screen.findByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('heading', { name: 'CP-A' })).toBeInTheDocument();
  });

  it('says that a class does not exist when that is the case', async () => {
    school(aClassPage(), { 'GET /api/classes/c1': () => refuseWith(404, 'CLASS_NOT_FOUND') });
    render(<ClassDetail id="c1" />, { wrapper: frenchTab() });

    expect(await screen.findByText('Classe introuvable.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });
});
