import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { MenusSection } from '@/components/canteen/menus-section';
import { HealthRecordsSection } from '@/components/health/health-records-section';
import { InfirmaryVisitsSection } from '@/components/health/infirmary-visits-section';
import { VaccinationsSection } from '@/components/health/vaccinations-section';
import { DrillsSection } from '@/components/security/drills-section';
import { IncidentsSection } from '@/components/security/incidents-section';
import { VisitorsSection } from '@/components/security/visitors-section';
import { AssignmentsSection } from '@/components/transport/assignments-section';
import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { inMenu } from '@/lib/test-utils/row-menu';

const AT = '2026-12-23T08:30:00.000Z';
/** Three pages of 25. */
const HOW_MANY = 60;

interface List {
  what: string;
  path: string;
  section: JSX.Element;
  /** The entry that carries this name. */
  entry: (name: string) => Record<string, unknown>;
  count: string;
  search?: string;
}

const LISTS: List[] = [
  {
    what: 'health records',
    path: '/api/health-records',
    section: <HealthRecordsSection canManage />,
    entry: (studentName) => ({ studentName, allergies: 'Arachides' }),
    count: 'dossiers',
    search: 'Rechercher un élève',
  },
  {
    what: 'infirmary visits',
    path: '/api/infirmary-visits',
    section: <InfirmaryVisitsSection canManage />,
    entry: (studentName) => ({ studentName, visitedAt: AT, reason: '-', outcome: 'SENT_HOME' }),
    count: 'passages',
    search: 'Rechercher un élève',
  },
  {
    what: 'vaccinations',
    path: '/api/vaccinations',
    section: <VaccinationsSection canManage />,
    entry: (studentName) => ({ studentName, vaccineName: 'DTP', administeredAt: '2026-01-05' }),
    count: 'vaccinations',
    search: 'Rechercher un élève',
  },
  {
    what: 'diets',
    path: '/api/meal-plans',
    section: <MealPlansSection canManage />,
    entry: (studentName) => ({ studentName, regime: 'HALAL', active: true }),
    count: 'régimes',
    search: 'Rechercher un élève',
  },
  {
    what: 'pupils on the bus',
    path: '/api/transport-assignments',
    section: <AssignmentsSection canManage />,
    entry: (studentName) => ({ studentName, routeName: 'Nord', direction: 'BOTH' }),
    count: 'affectations',
    search: 'Rechercher un élève',
  },
  {
    what: 'visitors',
    path: '/api/visitor-logs',
    section: <VisitorsSection />,
    entry: (visitorName) => ({ visitorName, checkInAt: AT }),
    count: 'visites',
    search: 'Rechercher un visiteur',
  },
  {
    what: 'incidents',
    path: '/api/security-incidents',
    section: <IncidentsSection />,
    entry: (location) => ({
      location,
      type: 'THEFT',
      severity: 'LOW',
      status: 'OPEN',
      occurredAt: AT,
    }),
    count: 'incidents',
    search: 'Rechercher un incident',
  },
  {
    what: 'menus',
    path: '/api/canteen-menus',
    section: <MenusSection canManage />,
    entry: (main) => ({ main, date: '2026-12-24', dishes: [], allergens: [] }),
    count: 'menus',
  },
  {
    what: 'drills',
    path: '/api/safety-drills',
    section: <DrillsSection />,
    entry: (notes) => ({ notes, type: 'FIRE', conductedAt: AT }),
    count: 'exercices',
  },
];

const nameOf = (n: number) => `Entrée ${String(n).padStart(3, '0')}`;

function open({ path, section, entry }: List) {
  const rows = Array.from({ length: HOW_MANY }, (_, i) => ({
    id: `e${i + 1}`,
    ...entry(nameOf(i + 1)),
  }));
  const register = fakeRegister(path, rows, (row) => JSON.stringify(row));
  const requested = fakeSchoolApi({
    ...register.routes,
    '/api/bus-routes': () => ({ items: [], total: 0 }),
  });
  renderScreen(section);
  return { user: userEvent.setup(), requested };
}

const press = (name: string) => screen.getByRole('button', { name });

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe('Long lists of care, canteen, bus and safety entries', () => {
  it.each(LISTS)('says how many $what there are and leads to the last one', async (list) => {
    const { user } = open(list);
    expect(await screen.findByText(nameOf(1))).toBeInTheDocument();
    expect(screen.getByText(`${HOW_MANY} ${list.count}`)).toBeInTheDocument();
    expect(screen.queryByText(nameOf(HOW_MANY))).not.toBeInTheDocument();

    await user.click(press('Suivant'));
    expect(await screen.findByText(nameOf(26))).toBeInTheDocument();
    await user.click(press('Suivant'));

    expect(await screen.findByText(nameOf(HOW_MANY))).toBeInTheDocument();
    expect(press('Suivant')).toBeDisabled();
  });

  it.each(LISTS.filter((list) => list.search))(
    'finds one of the $what by its name',
    async (list) => {
      const { user, requested } = open(list);
      await user.click(await screen.findByRole('button', { name: 'Suivant' }));
      await screen.findByText(nameOf(26));

      await user.type(screen.getByRole('searchbox', { name: list.search }), nameOf(HOW_MANY));

      expect(await screen.findByText(nameOf(HOW_MANY))).toBeInTheDocument();
      expect(screen.queryByText(nameOf(26))).not.toBeInTheDocument();
      expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument();
      // One request for what was typed, not one per letter.
      expect(requested.filter((url) => url.includes('search='))).toHaveLength(1);
    },
  );

  it('says that nothing matches, offers no creation, and goes back to the whole list', async () => {
    const { user } = open(LISTS[0]!);
    await screen.findByText(nameOf(1));

    await user.type(screen.getByRole('searchbox'), 'Personne');
    expect(await screen.findByText('Aucun résultat pour « Personne »')).toBeInTheDocument();
    // The button of the header stays; the empty list does not suggest to create another one.
    expect(screen.getAllByRole('button', { name: 'Nouveau dossier' })).toHaveLength(1);

    await user.click(press('Effacer la recherche'));
    expect(await screen.findByText(`${HOW_MANY} dossiers`)).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('goes back one page when the last entry of the last page is removed', async () => {
    const rows = Array.from({ length: 26 }, (_, i) => ({
      id: `e${i}`,
      visitorName: nameOf(i + 1),
      checkInAt: AT,
    }));
    fakeSchoolApi(fakeRegister('/api/visitor-logs', rows).routes);
    renderScreen(<VisitorsSection />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Suivant' }));
    await screen.findByText(nameOf(26));

    await user.click(await inMenu(user, 'Supprimer', nameOf(26)));
    await user.click(screen.getAllByRole('button', { name: 'Supprimer' }).at(-1)!);

    expect(await screen.findByText('25 visites')).toBeInTheDocument();
    expect(screen.getByText(nameOf(1))).toBeInTheDocument();
  });

  it('gives parents no search field: they only have their own children', async () => {
    signIn('PARENT');
    const register = fakeRegister('/api/health-records', [{ id: 'h1', studentName: nameOf(1) }]);
    fakeSchoolApi(register.routes);
    renderScreen(<HealthRecordsSection canManage={false} />);

    expect(await screen.findByText(nameOf(1))).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('1 dossier')).toBeInTheDocument());
  });
});
