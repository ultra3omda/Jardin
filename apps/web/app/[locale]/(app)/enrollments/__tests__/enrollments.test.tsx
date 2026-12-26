import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { router } from '@/lib/api/__tests__/fake-navigation';
import { fakeSchoolRoutes, frenchTab, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import EnrollmentsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const SCHOOL_SIZE = 600;

/** A school of 600, sorted by name, that answers one page at a time. `gone` is no longer there. */
function bigSchool({ gone }: { gone?: number } = {}) {
  return fakeSchoolRoutes({
    'GET /api/students': ({ query }) => {
      const page = Number(query.get('page') ?? 1);
      const pageSize = Number(query.get('pageSize') ?? 25);
      if (page === gone) return { items: [], total: (page - 1) * pageSize, page, pageSize };
      const matching = query.get('search') || query.get('classId') ? 40 : SCHOOL_SIZE;
      const first = (page - 1) * pageSize;
      const items = Array.from({ length: Math.min(pageSize, matching - first) }, (_, i) => ({
        id: `s${first + i}`,
        firstName: 'Lina',
        lastName: `Nom${first + i}`,
        dateOfBirth: '2019-03-08',
        sex: 'F',
        classroom: 'CP-A',
        classId: 'c1',
        class: { id: 'c1', name: 'CP-A', level: 'CP' },
        enrollmentDate: '2025-09-01',
        photoUrl: null,
        status: 'ACTIVE',
        archivedAt: null,
      }));
      return { items, total: matching, page, pageSize };
    },
    'GET /api/classes': () => ({
      items: [
        { id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' },
        { id: 'c7', name: 'CM2-B', level: 'CM2', schoolYear: '2026-2027' },
      ],
      total: 2,
    }),
  });
}

async function openPage() {
  const user = userEvent.setup();
  render(<EnrollmentsPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return user;
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe('Enrolments', () => {
  it('counts the whole school, whatever is on the page or being looked for', async () => {
    bigSchool();
    const user = await openPage();
    expect(await screen.findByText('600 élèves inscrits')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filtrer par classe'), 'c7');

    expect(await screen.findByText('40 élèves')).toBeInTheDocument();
    expect(screen.getByText('Page 1 sur 2')).toBeInTheDocument();
    expect(screen.getByText('600 élèves inscrits')).toBeInTheDocument();
  });

  it('looks for a name among all the pupils, not among those on the page', async () => {
    const sent = bigSchool();
    const user = await openPage();

    await user.type(screen.getByLabelText('Rechercher un élève'), 'Zouari');

    await waitFor(() => expect(sent.at(-1)?.query.get('search')).toBe('Zouari'));
  });

  it('offers every class of the school, and those who have none', async () => {
    const sent = bigSchool();
    const user = await openPage();
    const filter = screen.getByLabelText('Filtrer par classe');

    expect(
      within(filter)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Toutes les classes', 'Sans classe', 'CP-A (CP)', 'CM2-B (CM2)']);
    await user.selectOptions(filter, 'Sans classe');

    await waitFor(() => expect(sent.at(-1)?.query.get('classId')).toBe('none'));
  });

  it('goes from page to page, and back to the first one when the class changes', async () => {
    bigSchool();
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: /Suivant/ }));
    expect(await screen.findByText('Lina Nom25')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Filtrer par classe'), 'c7');

    expect(await screen.findByText('Lina Nom0')).toBeInTheDocument();
  });

  it('goes back a page when the one on screen is gone', async () => {
    const sent = bigSchool({ gone: 2 });
    const user = await openPage();

    await user.click(screen.getByRole('button', { name: 'Suivant' }));

    // The second one is asked for no longer than an instant: only the whole list can be waited for.
    const asked = () => sent.flatMap(({ query }) => query.get('page') ?? []);
    await waitFor(() => expect(asked()).toEqual(['1', '2', '1']));
    expect(screen.getByText('Lina Nom0')).toBeInTheDocument();
    expect(screen.queryByText('Aucun élève')).not.toBeInTheDocument();
  });

  it('opens the file of a pupil by a click on the line, or by the link of their name', async () => {
    bigSchool();
    const user = await openPage();
    const line = screen.getByRole('row', { name: /Lina Nom0/ });

    await user.click(within(line).getByText('CP-A'));
    expect(router.push).toHaveBeenLastCalledWith('/students/s0');

    // The name is the one link of the line, for the keyboard and for a screen reader: the line
    // itself is not a second stop, and no « Voir » link stands at its end.
    expect(within(line).getByRole('link', { name: 'Lina Nom0' })).toHaveAttribute(
      'href',
      '/students/s0',
    );
    expect(within(line).getAllByRole('link')).toHaveLength(1);
    expect(line).not.toHaveAttribute('tabindex');
  });

  it('offers to clear a search that finds nobody', async () => {
    const sent = bigSchool({ gone: 1 });
    const user = userEvent.setup();
    render(<EnrollmentsPage />, { wrapper: frenchTab() });

    await user.type(await screen.findByLabelText('Rechercher un élève'), 'zzz');
    expect(await screen.findByText('Aucun élève pour « zzz ».')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

    expect(screen.getByLabelText('Rechercher un élève')).toHaveValue('');
    await waitFor(() => expect(sent.at(-1)?.query.get('search')).toBeNull());
  });

  it('offers to try again when the list could not be loaded', async () => {
    fakeSchoolRoutes({ 'GET /api/students': () => refuseWith(503, 'DOWN') });
    render(<EnrollmentsPage />, { wrapper: frenchTab() });

    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.queryByText(/élèves inscrits/)).not.toBeInTheDocument();
  });
});
