import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRouter } from '@/i18n/routing';
import { closeSchool, pupil, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { TenantType, UserRole } from '@/lib/auth/types';
import { anOverview, FULL_DAY } from '@/lib/dashboard/__tests__/an-overview';
import DashboardPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const TODAY = '2026-12-23';

const child = (id: string, firstName: string) => ({
  ...pupil(id, firstName, 'Gharbi'),
  className: 'Petite section',
  classLevel: 'PS',
});

const journalOf = (studentId: string, studentName: string, content: object = {}) => ({
  id: `j-${studentId}`,
  studentId,
  studentName,
  date: TODAY,
  meals: null,
  nap: null,
  mood: null,
  bathroom: null,
  activitiesNote: null,
  generalNote: null,
  photoUrl: null,
  authorId: 'u1',
  createdAt: '',
  updatedAt: '',
  ...content,
});

interface Day {
  overview?: Partial<DashboardOverview>;
  routes?: Record<string, (request: SentRequest) => unknown>;
}

/** Opens the first screen of someone, in a school where `overview` was recorded today. */
function openAs(role: UserRole, school: TenantType, { overview, routes }: Day = {}) {
  signIn(role);
  inSchoolOf(school);
  const sent = fakeSchoolRoutes({
    'GET /api/dashboard/overview': () => anOverview(overview),
    'GET /api/students/my-children': () => [],
    'GET /api/students/directory': () => ({ items: [], total: 0 }),
    'GET /api/journal': () => ({ items: [], total: 0 }),
    'GET /api/security-incidents': () => ({ items: [], total: 0 }),
    ...routes,
  });
  render(<DashboardPage />, { wrapper: frenchTab() });
  return sent;
}

const card = (label: string) => {
  const found = screen.getByText(label).closest('a');
  if (!found) throw new Error(`« ${label} » is not on a card that leads somewhere`);
  return found;
};
const panel = (name: string | RegExp) => screen.findByRole('region', { name });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T08:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  closeSchool();
});

describe('when the figures cannot be read', () => {
  it('says so and asks again, instead of showing zeros or an all clear', async () => {
    const answers = [refuseWith(500, 'INTERNAL_ERROR'), FULL_DAY];
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', {
      routes: { 'GET /api/dashboard/overview': () => answers.shift() },
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Impossible de charger votre tableau de bord.');
    expect(screen.queryByText(/rien à traiter/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Élèves')).not.toBeInTheDocument();
    expect(screen.queryByText(/aucune (note|absence|annonce)/i)).not.toBeInTheDocument();

    await userEvent.click(within(alert).getByRole('button', { name: 'Réessayer' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(card('Élèves')).toHaveTextContent('14');
  });

  it('does not say that all is in order while they are on their way', () => {
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', {
      routes: { 'GET /api/dashboard/overview': () => new Promise(() => {}) },
    });

    expect(screen.queryByText(/rien à traiter/i)).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: /chargement/i })).toBeInTheDocument();
  });

  it('tells a parent that the list of their children is missing', async () => {
    openAs('PARENT', 'PRIMARY_SCHOOL', {
      routes: { 'GET /api/students/my-children': () => refuseWith(500, 'INTERNAL_ERROR') },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Impossible de charger la liste de vos enfants.',
    );
  });
});

/** Whether `first` is read before `second` on the page. */
const comesBefore = (first: Element, second: Element) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('each role opens on what concerns it', () => {
  it('the direction reads what is to be handled, the shortcuts beside it, then the figures', async () => {
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', { overview: FULL_DAY });
    const toDo = await panel("À traiter aujourd'hui");
    const shortcuts = screen.getByRole('navigation', { name: 'Raccourcis' });

    expect(comesBefore(toDo, shortcuts)).toBe(true);
    expect(comesBefore(shortcuts, card('Élèves'))).toBe(true);
    expect(comesBefore(card('Élèves'), await panel('Absences du jour'))).toBe(true);
    // The day in a sentence, under the greeting.
    expect(screen.getByText("2 absences ou retards aujourd'hui. 1 facture en retard.")).toBeVisible();
    // No filled button here: what is to be handled opens with outlines.
    expect(document.querySelector('a.bg-primary, button.bg-primary')).toBeNull();
  });

  it('the direction reads the name of its school beside the day', async () => {
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', { overview: FULL_DAY });
    await screen.findByText('Élèves');

    expect(screen.getByText('mercredi 23 décembre 2026').parentElement).toHaveTextContent(
      'mercredi 23 décembre 2026 · École du test',
    );
  });

  it('a teacher reaches the roll call first, in one press, before any figure', async () => {
    openAs('TEACHER', 'PRIMARY_SCHOOL', { overview: FULL_DAY });
    await screen.findByText('Mes élèves');
    const shortcuts = within(screen.getByRole('navigation', { name: 'Raccourcis' }));
    const [first] = shortcuts.getAllByRole('link');

    expect(first).toHaveAccessibleName("Faire l'appel");
    expect(first).toHaveAttribute('href', '/absences');
    expect(comesBefore(first as HTMLElement, card('Mes élèves'))).toBe(true);
    expect(document.querySelectorAll('a.bg-primary, button.bg-primary')).toHaveLength(1);
  });

  it('a parent of a nursery reads the day of their child before anything about money', async () => {
    openAs('PARENT', 'KINDERGARTEN', {
      overview: FULL_DAY,
      routes: {
        'GET /api/students/my-children': () => [child('s1', 'Sami')],
        'GET /api/journal': () => ({
          items: [journalOf('s1', 'Sami Gharbi', { meals: 'Un peu', mood: 'UPSET' })],
          total: 1,
        }),
      },
    });
    const day = await screen.findByRole('article', { name: 'Sami Gharbi' });
    const toPay = await panel('À faire');

    expect(within(day).getByRole('list', { name: 'Fil du jour' })).toBeInTheDocument();
    expect(within(day).getByRole('img', { name: 'Repas : 1 sur 4' })).toBeInTheDocument();
    expect(comesBefore(day, toPay)).toBe(true);
    expect(comesBefore(toPay, screen.getByRole('navigation', { name: 'Tout le reste' }))).toBe(
      true,
    );
    expect(document.body.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('a parent with nothing to do is not shown an empty list of things to do', async () => {
    openAs('PARENT', 'PRIMARY_SCHOOL', { overview: { totalStudents: 1 } });
    await panel('Dernières notes');

    expect(screen.queryByRole('region', { name: /À faire|À traiter/ })).not.toBeInTheDocument();
    // How many children they have is no news to them: it is a title, not a figure.
    expect(screen.getAllByText('Mes enfants')).toEqual([
      screen.getByRole('heading', { name: 'Mes enfants' }),
    ]);
  });

  it('a parent of a primary school reads of their children, then of their marks, then of money', async () => {
    openAs('PARENT', 'PRIMARY_SCHOOL', {
      overview: FULL_DAY,
      routes: { 'GET /api/students/my-children': () => [child('s1', 'Sami')] },
    });
    const children = await panel('Mes enfants');
    const marks = await panel('Dernières notes');

    expect(comesBefore(children, marks)).toBe(true);
    expect(comesBefore(marks, await panel('À faire'))).toBe(true);
    expect(comesBefore(marks, card('Reste à payer'))).toBe(true);
  });
});

describe('the direction of a primary school', () => {
  it('reads figures that say what they count, each leading to its list', async () => {
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', { overview: FULL_DAY });
    await screen.findByText('Élèves');

    expect(card('Factures en retard')).toHaveTextContent(/1\s*450,125 TND à recouvrer/);
    expect(card('Factures en retard')).toHaveAttribute('href', '/billing?status=OVERDUE');
    expect(card("Présence aujourd'hui")).toHaveTextContent(/92 %\s*Appel fait dans 1 classe sur 2/);
    expect(card('Moyenne générale')).toHaveTextContent(/12,50\s*Trimestre 1/);
  });

  it('hears each card as one sentence', async () => {
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', { overview: { ...FULL_DAY, attendanceRate: null } });

    expect(await screen.findByRole('link', { name: 'Élèves : 14, 2 classes' })).toHaveAttribute(
      'href',
      '/students',
    );
    expect(
      screen.getByRole('link', { name: "Présence aujourd'hui : Appel non fait" }),
    ).toHaveAttribute('href', '/absences');
  });

  it('knows that the register is not called yet', async () => {
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', { overview: { totalStudents: 14 } });
    await screen.findByText('Élèves');

    expect(card("Présence aujourd'hui")).toHaveTextContent('Appel non fait');
    const absences = await panel('Absences du jour');
    expect(absences).toHaveTextContent("L'appel n'est pas encore fait aujourd'hui.");
    expect(absences).not.toHaveTextContent('0');
  });

  it('says how many more are missing than the ones it names', async () => {
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', {
      overview: {
        attendanceTaken: true,
        todayAttendance: { present: 90, absent: 9, late: 1, excused: 1 },
        absentStudents: Array.from({ length: 8 }, (_, i) => ({
          name: `Élève ${i}`,
          className: i ? 'CP' : null,
          status: 'ABSENT' as const,
        })),
      },
    });
    const absences = await panel('Absences du jour');

    expect(absences).toHaveTextContent('et 3 autres');
    // A count by status, each with its shape and its word, then the names.
    const absent = within(absences).getByText('Absents').closest('[data-status]');
    expect(absent).toHaveAttribute('data-status', 'negative');
    expect(absent).toHaveTextContent(/^Absents\s*9$/);
    expect(absent?.querySelector('svg')).toHaveClass('lucide-triangle-alert');
    expect(within(absences).getAllByText('Absent')[0]?.closest('[data-status]')).toHaveAttribute(
      'data-status',
      'negative',
    );
    expect(within(absences).getByRole('link', { name: 'Voir les absences' })).toHaveAttribute(
      'href',
      '/absences',
    );
  });

  it('has no button that does nothing', async () => {
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', { overview: FULL_DAY });
    await screen.findByText('Élèves');

    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('reads the day it is at the school', async () => {
    openAs('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', { overview: { today: '2026-12-24' } });

    expect(await screen.findByText('jeudi 24 décembre 2026')).toBeInTheDocument();
  });
});

describe('the direction and the educators of a nursery', () => {
  const inClass = (classId: string, ...who: Parameters<typeof pupil>) => ({
    ...pupil(...who),
    classId,
  });
  const NURSERY = {
    'GET /api/classes': () => ({ items: [{ id: 'mine', name: 'Petite section' }], total: 1 }),
    'GET /api/students/directory': () => ({
      items: [inClass('mine', 's1', 'Aziz', 'Gharbi'), inClass('mine', 's2', 'Lina', 'Sassi')],
      total: 2,
    }),
    'GET /api/journal': () => ({ items: [journalOf('s1', 'Aziz Gharbi')], total: 1 }),
  };

  it.each(['SCHOOL_ADMIN', 'TEACHER'] as const)(
    '%s sees whose day is not told yet',
    async (role) => {
      const sent = openAs(role, 'KINDERGARTEN', { routes: NURSERY });
      const journal = await panel('Journal du jour');

      expect(await within(journal).findByText('1 enfant sur 2')).toBeInTheDocument();
      expect(journal).toHaveTextContent('Lina Sassi');
      expect(journal).not.toHaveTextContent('Aziz Gharbi');
      expect(within(journal).getByRole('link', { name: 'Remplir le journal' })).toHaveAttribute(
        'href',
        '/journal',
      );
      const asked = sent.find(({ path }) => path === '/api/journal');
      expect(asked?.query.get('date')).toBe(TODAY);
    },
  );

  it('names both of two children who have the same name', async () => {
    const complained = vi.spyOn(console, 'error');
    openAs('SCHOOL_ADMIN', 'KINDERGARTEN', {
      routes: {
        ...NURSERY,
        'GET /api/students/directory': () => ({
          items: ['s2', 's3'].map((id) => inClass('mine', id, 'Lina', 'Sassi')),
          total: 2,
        }),
      },
    });
    const journal = await panel('Journal du jour');

    expect(await within(journal).findAllByText('Lina Sassi')).toHaveLength(2);
    // React tells the lines of a list apart by their key, and says so when two have the same.
    expect(complained).not.toHaveBeenCalled();
    complained.mockRestore();
  });

  describe('with another class next door', () => {
    const NEXT_DOOR = {
      ...NURSERY,
      'GET /api/students/directory': () => ({
        items: [
          inClass('mine', 's1', 'Aziz', 'Gharbi'),
          inClass('mine', 's2', 'Lina', 'Sassi'),
          inClass('next-door', 's3', 'Omar', 'Ayadi'),
        ],
        total: 3,
      }),
    };

    it('asks an educator for the children of their own classes this year', async () => {
      const sent = openAs('TEACHER', 'KINDERGARTEN', { routes: NEXT_DOOR });
      const journal = await panel('Journal du jour');

      expect(await within(journal).findByText('1 enfant sur 2')).toBeInTheDocument();
      expect(journal).not.toHaveTextContent('Omar Ayadi');
      const asked = sent.find(({ path }) => path === '/api/classes');
      expect(asked?.query.toString()).toBe('mine=true&schoolYear=2026-2027');
    });

    it('shows the direction all of them', async () => {
      openAs('SCHOOL_ADMIN', 'KINDERGARTEN', { routes: NEXT_DOOR });
      const journal = await panel('Journal du jour');

      expect(await within(journal).findByText('1 enfant sur 3')).toBeInTheDocument();
      expect(journal).toHaveTextContent('Omar Ayadi');
    });

    it('asks nothing of an educator who has no class this year', async () => {
      openAs('TEACHER', 'KINDERGARTEN', {
        routes: { ...NEXT_DOOR, 'GET /api/classes': () => ({ items: [], total: 0 }) },
      });
      const journal = await panel('Journal du jour');

      expect(
        await within(journal).findByText('Aucun enfant ne vous est confié cette année.'),
      ).toBeInTheDocument();
      expect(within(journal).getByRole('link', { name: 'Voir le journal' })).toBeInTheDocument();
    });

    it('says so when the classes of an educator could not be read', async () => {
      openAs('TEACHER', 'KINDERGARTEN', {
        routes: { ...NEXT_DOOR, 'GET /api/classes': () => refuseWith(500, 'INTERNAL_ERROR') },
      });

      expect(await screen.findByText('Impossible de charger le journal.')).toBeInTheDocument();
    });
  });

  it('says when every day is told', async () => {
    openAs('TEACHER', 'KINDERGARTEN', {
      routes: {
        ...NURSERY,
        'GET /api/journal': () => ({
          items: [journalOf('s1', 'Aziz Gharbi'), journalOf('s2', 'Lina Sassi')],
          total: 2,
        }),
      },
    });

    expect(
      await screen.findByText('Le journal de tous les enfants est rempli.'),
    ).toBeInTheDocument();
  });
});

describe('a parent of a nursery', () => {
  const lunch = { meals: 'La moitié', nap: '1 h 30', mood: 'HAPPY', generalNote: 'Belle journée.' };

  it('reads the day of their child, under their name', async () => {
    openAs('PARENT', 'KINDERGARTEN', {
      routes: {
        'GET /api/students/my-children': () => [child('s1', 'Sami')],
        'GET /api/journal': () => ({ items: [journalOf('s1', 'Sami Gharbi', lunch)], total: 1 }),
      },
    });

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent("Aujourd'hui");
    expect(
      await screen.findByRole('heading', { level: 1, name: "Sami aujourd'hui" }),
    ).toBeInTheDocument();
    const day = await screen.findByRole('article', { name: 'Sami Gharbi' });
    expect(day).toHaveTextContent('A mangé la moitié');
    expect(day).toHaveTextContent('1 h 30');
    expect(day).toHaveTextContent('Joyeux');
    expect(day).toHaveTextContent('Belle journée.');
  });

  it('sees which of their children has nothing written yet', async () => {
    openAs('PARENT', 'KINDERGARTEN', {
      routes: {
        'GET /api/students/my-children': () => [child('s1', 'Sami'), child('s2', 'Nour')],
        'GET /api/journal': () => ({ items: [journalOf('s1', 'Sami Gharbi', lunch)], total: 1 }),
      },
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: "Vos enfants aujourd'hui" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: 'Nour Gharbi' })).toHaveTextContent(
      'Pas encore rempli',
    );
  });

  it('knows when the journal could not be read', async () => {
    openAs('PARENT', 'KINDERGARTEN', {
      routes: {
        'GET /api/students/my-children': () => [child('s1', 'Sami')],
        'GET /api/journal': () => refuseWith(500, 'INTERNAL_ERROR'),
      },
    });

    expect(await screen.findByText('Impossible de charger le journal.')).toBeInTheDocument();
    expect(screen.queryByText('Pas encore rempli')).not.toBeInTheDocument();
  });
});

describe('a parent of a primary school', () => {
  it('finds each of their children, and their marks out of 20', async () => {
    openAs('PARENT', 'PRIMARY_SCHOOL', {
      overview: {
        totalStudents: 2,
        newGrades: 1,
        recentGrades: [
          { studentName: 'Sami Gharbi', subject: 'Français', score: 5, maxScore: 8, date: '' },
        ],
      },
      routes: {
        'GET /api/students/my-children': () => [
          child('s1', 'Sami'),
          { ...child('s2', 'Nour'), className: null },
        ],
      },
    });
    const children = within(await panel('Mes enfants'));

    expect(await children.findByRole('link', { name: /Sami Gharbi/ })).toHaveAttribute(
      'href',
      '/children/s1',
    );
    expect(children.getByRole('link', { name: /Nour Gharbi/ })).toHaveTextContent('Sans classe');
    expect(await panel('Dernières notes')).toHaveTextContent('12,50/20');
  });

  it('writes a mark in ink, good or failing: never in red or green', async () => {
    const mark = { studentName: 'Sami Gharbi', subject: 'Français', maxScore: 20, date: '' };
    const recentGrades = [17.5, 6].map((score) => ({ ...mark, score }));
    openAs('PARENT', 'PRIMARY_SCHOOL', { overview: { recentGrades } });
    const marks = within(await panel('Dernières notes'));

    expect(marks.getByText('6,00/20')).toHaveClass('text-foreground', 'tabular-nums');
    expect(marks.getByText('17,50/20').className).toBe(marks.getByText('6,00/20').className);
  });

  it('is told what to do when no child is linked to their account', async () => {
    openAs('PARENT', 'PRIMARY_SCHOOL');

    expect(
      await screen.findByText(
        "Aucun enfant n'est rattaché à votre compte. Demandez à l'établissement de le faire.",
      ),
    ).toBeInTheDocument();
  });
});

describe('the staff', () => {
  const incident = {
    id: 'i1',
    type: 'FIRE',
    severity: 'HIGH',
    location: 'Cuisine',
    occurredAt: '2026-12-22T10:00:00Z',
    description: 'Fumée dans la cuisine',
    status: 'OPEN',
  };

  it('sees its own figures, and nothing of the money of the school', async () => {
    openAs('STAFF', 'PRIMARY_SCHOOL', { overview: FULL_DAY });
    await screen.findByText('Repas réservés');

    expect(card('Repas réservés')).toHaveTextContent('48');
    expect(card('Lignes de bus')).toHaveTextContent('3');
    expect(card("Passages à l'infirmerie")).toHaveTextContent('1');
    expect(screen.queryByText(/TND|facture/)).not.toBeInTheDocument();
  });

  it('sees the incidents that are still open', async () => {
    const sent = openAs('STAFF', 'PRIMARY_SCHOOL', {
      routes: { 'GET /api/security-incidents': () => ({ items: [incident], total: 7 }) },
    });
    const incidents = await panel('Incidents en cours');

    expect(await within(incidents).findByText('Fumée dans la cuisine')).toBeInTheDocument();
    expect(incidents).toHaveTextContent(/Incendie, \W?Cuisine\W?, 22 déc\. 2026/);
    expect(incidents).toHaveTextContent('et 6 autres');
    const asked = sent.find(({ path }) => path === '/api/security-incidents');
    expect(asked?.query.get('status')).toBe('OPEN');
  });

  it('is not told that all is quiet when the incidents cannot be read', async () => {
    openAs('STAFF', 'PRIMARY_SCHOOL', {
      routes: { 'GET /api/security-incidents': () => refuseWith(500, 'INTERNAL_ERROR') },
    });

    expect(await screen.findByText('Impossible de charger les incidents.')).toBeInTheDocument();
    expect(screen.queryByText('Aucun incident en cours.')).not.toBeInTheDocument();
  });
});

it.each([
  ['SUPER_ADMIN', '/admin'],
  ['COMMERCIAL', '/commercial'],
] as const)('sends a %s to their own first screen', async (role, home) => {
  signIn(role);
  const sent = fakeSchoolRoutes({});
  render(<DashboardPage />, { wrapper: frenchTab() });

  await waitFor(() => expect(useRouter().replace).toHaveBeenCalledWith(home));
  expect(sent).toEqual([]);
});
