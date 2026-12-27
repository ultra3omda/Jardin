import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { SchoolClass } from '@/lib/api/classes';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';
import { ClassesList } from '../classes-list';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const aClass = (overrides: Partial<SchoolClass>): SchoolClass => ({
  id: 'c1',
  name: 'CP-A',
  level: 'CP',
  schoolYear: '2026-2027',
  createdAt: '2026-08-20T08:00:00.000Z',
  updatedAt: '2026-08-20T08:00:00.000Z',
  studentCount: 23,
  ...overrides,
});

const THIS_YEAR = aClass({});
const LAST_YEAR = aClass({ id: 'c0', schoolYear: '2025-2026', studentCount: 0 });
const NEXT_YEAR = aClass({ id: 'c2', name: 'CE1-A', level: 'CE1', schoolYear: '2027-2028' });

/** A school that keeps the classes it is sent, like the real one. */
function school(classes: SchoolClass[], routes: Record<string, () => unknown> = {}) {
  let kept = classes;
  return fakeSchoolRoutes({
    'GET /api/classes': () => ({ items: kept, total: kept.length }),
    'POST /api/classes': ({ body }: SentRequest) => {
      const created = aClass({ id: 'new', studentCount: 0, ...(body as Partial<SchoolClass>) });
      kept = [...kept, created];
      return created;
    },
    ...routes,
  });
}

async function openList() {
  const user = userEvent.setup();
  render(<ClassesList />, { wrapper: frenchTab() });
  await screen.findByRole('list');
  return user;
}

const names = () => screen.getAllByRole('listitem').map((item) => item.textContent);
const optionsOf = (select: HTMLElement) =>
  within(select)
    .getAllByRole('option')
    .map((option) => option.textContent);
const written = (sent: SentRequest[]) => sent.filter((request) => request.method !== 'GET');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-05T10:00:00Z') });
  useToastStore.setState({ toasts: [] });
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('Classes of the school', () => {
  it('says which classes have lessons to hand over', async () => {
    school([
      aClass({ lessonsToReassign: 3 }),
      aClass({ id: 'c3', name: 'CP-B', lessonsToReassign: 1 }),
      aClass({ id: 'c4', name: 'CP-C', lessonsToReassign: 0 }),
    ]);
    await openList();

    const [cpA, cpB, cpC] = names();
    expect(cpA).toContain('3 cours à réattribuer');
    expect(cpB).toContain('1 cours à réattribuer');
    expect(cpC).not.toContain('réattribuer');
  });

  it('shows the school year in progress, and the others on request', async () => {
    school([NEXT_YEAR, THIS_YEAR, LAST_YEAR]);
    const user = await openList();
    const year = screen.getByLabelText('Année scolaire');

    expect(names()).toEqual([expect.stringContaining('CP-A')]);
    expect(screen.getByRole('link', { name: 'CP-A' })).toHaveAttribute('href', '/classes/c1');
    expect(optionsOf(year)).toEqual(['2026-2027', '2027-2028', '2025-2026']);

    await user.selectOptions(year, '2025-2026');

    expect(screen.getByRole('link', { name: 'CP-A' })).toHaveAttribute('href', '/classes/c0');
  });

  it('leads from a class of the year in progress to what is done every day for it', async () => {
    school([THIS_YEAR, NEXT_YEAR]);
    const user = await openList();

    const addressOf = (name: string) =>
      screen.queryByRole('link', { name })?.getAttribute('href') ?? null;
    expect([addressOf('Appel : CP-A'), addressOf('Emploi du temps : CP-A')]).toEqual([
      '/absences?class=c1',
      '/schedule?class=c1',
    ]);

    // Nobody calls the roll of a year that has not begun.
    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2027-2028');
    expect(addressOf('CE1-A')).toBe('/classes/c2');
    expect(addressOf('Appel : CE1-A')).toBeNull();
  });

  it('says how many pupils each class has', async () => {
    school([THIS_YEAR, aClass({ id: 'c3', name: 'CP-B', studentCount: 1 })]);
    await openList();

    expect(names()).toEqual([
      expect.stringContaining('23 élèves'),
      expect.stringMatching(/, 1 élève(?!s)/),
    ]);
  });

  it('keeps what was typed for a new class from a slip of Escape', async () => {
    school([THIS_YEAR]);
    const user = await openList();

    await user.click(screen.getByRole('button', { name: 'Nouvelle classe' }));
    await user.type(within(screen.getByRole('dialog')).getByLabelText(/Nom/), 'CP-C');
    await user.keyboard('{Escape}');

    expect(within(screen.getByRole('dialog')).getByLabelText(/Nom/)).toHaveValue('CP-C');
  });

  it('creates a class in the year in progress, with the next one offered', async () => {
    const sent = school([THIS_YEAR]);
    const user = await openList();

    await user.click(screen.getByRole('button', { name: 'Nouvelle classe' }));
    const dialog = screen.getByRole('dialog');
    const year = within(dialog).getByLabelText(/Année scolaire/);
    expect(year).toHaveValue('2026-2027');
    expect(optionsOf(year)).toEqual(['2026-2027 (en cours)', '2027-2028 (à venir)']);
    await user.type(within(dialog).getByLabelText(/Nom/), ' CP-C ');
    await user.type(within(dialog).getByLabelText(/Niveau/), 'CP');
    await user.click(within(dialog).getByRole('button', { name: 'Créer la classe' }));

    expect(await screen.findByRole('link', { name: 'CP-C' })).toBeInTheDocument();
    expect(written(sent).map((r) => r.body)).toEqual([
      { name: 'CP-C', level: 'CP', schoolYear: '2026-2027' },
    ]);
  });

  it('goes on in the year being prepared', async () => {
    school([THIS_YEAR]);
    const user = await openList();
    await user.click(screen.getByRole('button', { name: 'Nouvelle classe' }));
    await user.type(screen.getByLabelText(/Nom/), 'CE1-A');
    await user.type(screen.getByLabelText(/Niveau/), 'CE1');
    await user.selectOptions(
      within(screen.getByRole('dialog')).getByLabelText(/Année scolaire/),
      '2027-2028',
    );
    await user.click(screen.getByRole('button', { name: 'Créer la classe' }));

    // The class that was just created is on the screen, not in a year that is not shown.
    await waitFor(() => expect(names()).toEqual([expect.stringContaining('CE1-A')]));
    await user.click(screen.getByRole('button', { name: 'Nouvelle classe' }));

    expect(within(screen.getByRole('dialog')).getByLabelText(/Année scolaire/)).toHaveValue(
      '2027-2028',
    );
  });

  it('says what is missing instead of sending it', async () => {
    const sent = school([THIS_YEAR]);
    const user = await openList();

    await user.click(screen.getByRole('button', { name: 'Nouvelle classe' }));
    await user.click(screen.getByRole('button', { name: 'Créer la classe' }));

    const name = screen.getByLabelText(/Nom/);
    expect(name).toHaveAccessibleDescription('Ce champ est obligatoire.');
    expect(name).toHaveFocus();
    expect(screen.getByLabelText(/Niveau/)).toHaveAccessibleDescription(
      'Ce champ est obligatoire.',
    );
    expect(written(sent)).toEqual([]);
  });

  it('moves a class created in the wrong year', async () => {
    const sent = school([THIS_YEAR, NEXT_YEAR], {
      'PATCH /api/classes/c2': () => ({ ...NEXT_YEAR, schoolYear: '2026-2027' }),
    });
    const user = await openList();
    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2027-2028');

    await user.click(await inMenu(user, 'Modifier', 'CE1-A'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText(/Année scolaire/)).toHaveValue('2027-2028');
    await user.selectOptions(within(dialog).getByLabelText(/Année scolaire/), '2026-2027');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(written(sent).map((r) => r.body)).toEqual([
      { name: 'CE1-A', level: 'CE1', schoolYear: '2026-2027' },
    ]);
  });

  it('keeps what was typed when the year can no longer change', async () => {
    school([THIS_YEAR], {
      'PATCH /api/classes/c1': () =>
        refuseWith(409, 'CLASS_YEAR_LOCKED', 'L’année de cette classe ne peut plus changer.'),
    });
    const user = await openList();

    await user.click(await inMenu(user, 'Modifier', 'CP-A'));
    await user.selectOptions(
      within(screen.getByRole('dialog')).getByLabelText(/Année scolaire/),
      '2027-2028',
    );
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/ne peut plus changer/);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('says what to do with the pupils of a class that cannot be deleted', async () => {
    school([THIS_YEAR], {
      'DELETE /api/classes/c1': () => refuseWith(409, 'CLASS_NOT_EMPTY', { studentCount: 23 }),
    });
    const user = await openList();

    await user.click(await inMenu(user, 'Supprimer', 'CP-A'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() =>
      expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual([
        'Élèves encore dans cette classe : 23. Changez-les de classe avant de la supprimer.',
      ]),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens on the last year that has classes when the new one is still empty', async () => {
    vi.setSystemTime(new Date('2027-08-10T10:00:00Z'));
    school([THIS_YEAR, LAST_YEAR]);
    const user = await openList();

    expect(screen.getByLabelText('Année scolaire')).toHaveValue('2026-2027');
    await user.click(screen.getByRole('button', { name: 'Nouvelle classe' }));

    expect(within(screen.getByRole('dialog')).getByLabelText(/Année scolaire/)).toHaveValue(
      '2027-2028',
    );
  });

  it('only shows a teacher what a teacher can do', async () => {
    signIn('TEACHER');
    school([THIS_YEAR]);
    await openList();

    expect(screen.queryByRole('button', { name: /Nouvelle|Modifier|Supprimer/ })).toBeNull();
  });
});
