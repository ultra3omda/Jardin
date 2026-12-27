import { screen, waitFor, within } from '@testing-library/react';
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
import { RoutesSection } from '@/components/transport/routes-section';
import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';

const LINA = { studentId: 's1', studentName: 'Lina Ben Ali' };
const AT = '2026-12-23T08:30:00.000Z';
const NORTH = {
  id: 'b1',
  name: 'Ligne Nord',
  driverName: null,
  driverPhone: null,
  vehiclePlate: null,
  departureTime: '07:15',
  returnTime: null,
  status: 'ACTIVE',
  capacity: null,
  stops: [{ id: 'st1', name: 'Ariana', order: 0, pickupTime: null }],
  assignmentCount: 3,
};

interface Deletion {
  what: string;
  path: string;
  entry: { id: string };
  section: JSX.Element;
  /** What the button of the entry says of it, to tell it from the next one. */
  about: string;
  question: string;
  consequence: RegExp;
}

const DELETIONS: Deletion[] = [
  {
    what: 'a health record',
    path: '/api/health-records',
    entry: { id: 'h1', ...LINA, allergies: 'Arachides' } as { id: string },
    section: <HealthRecordsSection canManage />,
    about: 'Lina Ben Ali',
    question: 'Supprimer le dossier de Lina Ben Ali ?',
    consequence: /allergies.*infirmerie.*cantine/,
  },
  {
    what: 'an infirmary visit',
    path: '/api/infirmary-visits',
    entry: { id: 'v1', ...LINA, visitedAt: AT, reason: 'Fièvre', outcome: 'SENT_HOME' } as {
      id: string;
    },
    section: <InfirmaryVisitsSection canManage />,
    about: 'Lina Ben Ali',
    question: 'Supprimer le passage de Lina Ben Ali ?',
    consequence: /23 déc\. 2026.*registre.*parents/,
  },
  {
    what: 'a vaccination',
    path: '/api/vaccinations',
    entry: { id: 'x1', ...LINA, vaccineName: 'DTP', administeredAt: '2026-01-05' } as {
      id: string;
    },
    section: <VaccinationsSection canManage />,
    about: 'Lina Ben Ali',
    question: 'Supprimer le vaccin « DTP » de Lina Ben Ali ?',
    consequence: /carnet.*parents/,
  },
  {
    what: 'a diet',
    path: '/api/meal-plans',
    entry: { id: 'm1', ...LINA, regime: 'VEGETARIAN', allergies: null, active: true } as {
      id: string;
    },
    section: <MealPlansSection canManage />,
    about: 'Lina Ben Ali',
    question: 'Supprimer le régime de Lina Ben Ali ?',
    consequence: /cantine ne verra plus.*dossier de santé/,
  },
  {
    what: 'the menu of a day',
    path: '/api/canteen-menus',
    entry: { id: 'j1', date: '2026-12-24', main: 'Couscous', dishes: [], allergens: [] } as {
      id: string;
    },
    section: <MenusSection canManage />,
    about: 'jeudi 24 décembre 2026',
    question: 'Supprimer le menu du jeudi 24 décembre 2026 ?',
    consequence: /réservations.*gardées/,
  },
  {
    what: 'a bus line',
    path: '/api/bus-routes',
    entry: NORTH,
    section: <RoutesSection canManage />,
    about: 'Ligne Nord',
    question: 'Supprimer « Ligne Nord » ?',
    consequence: /3 élèves.*plus de place/,
  },
  {
    what: 'a seat on the bus',
    path: '/api/transport-assignments',
    entry: { id: 'a1', ...LINA, routeName: 'Ligne Nord', stopName: null, direction: 'BOTH' } as {
      id: string;
    },
    section: <AssignmentsSection canManage />,
    about: 'Lina Ben Ali',
    question: "Supprimer l'affectation de Lina Ben Ali ?",
    consequence: /plus de place sur « Ligne Nord »/,
  },
  {
    what: 'a visitor',
    path: '/api/visitor-logs',
    entry: { id: 'p1', visitorName: 'Mme Gharbi', checkInAt: AT } as { id: string },
    section: <VisitorsSection />,
    about: 'Mme Gharbi',
    question: 'Supprimer la visite de Mme Gharbi ?',
    consequence: /23 déc\. 2026.*registre des visiteurs/,
  },
  {
    what: 'an incident',
    path: '/api/security-incidents',
    entry: { id: 'i1', type: 'THEFT', severity: 'LOW', occurredAt: AT, status: 'OPEN' } as {
      id: string;
    },
    section: <IncidentsSection />,
    about: 'Vol, 23 déc. 2026, 09:30',
    question: "Supprimer l'incident « Vol » ?",
    consequence: /23 déc\. 2026.*« Résoudre »/,
  },
  {
    what: 'a drill',
    path: '/api/safety-drills',
    entry: { id: 'd1', type: 'FIRE', conductedAt: AT } as { id: string },
    section: <DrillsSection />,
    about: 'Incendie, 23 déc. 2026, 09:30',
    question: "Supprimer l'exercice « Incendie » ?",
    consequence: /23 déc\. 2026.*registre/,
  },
];

const press = (name: RegExp | string) => screen.getByRole('button', { name });
const lastToast = () => useToastStore.getState().toasts.at(-1);

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(() => {
  useToastStore.setState({ toasts: [] });
  closeSchool();
});

describe('Deleting an entry of the care and safety registers', () => {
  it.each(DELETIONS)(
    'asks first for $what, says what happens, and sends nothing until confirmed',
    async ({ path, entry, section, about, question, consequence }) => {
      const user = userEvent.setup();
      const register = fakeRegister(path, [entry]);
      fakeSchoolApi(register.routes);
      renderScreen(section);

      await user.click(await inMenu(user, 'Supprimer', about));
      expect(screen.getByRole('dialog', { name: question })).toHaveTextContent(consequence);
      await user.click(press('Annuler'));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(register.writes).toEqual([]);

      await user.click(await inMenu(user, 'Supprimer', about));
      await user.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }),
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(register.writes).toEqual([
        { method: 'DELETE', path: `${path}/${entry.id}`, body: undefined },
      ]);
      expect(lastToast()?.variant).toBe('success');
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: /^Actions : / })).not.toBeInTheDocument(),
      );
    },
  );

  it('asks before removing a stop, whose pupils stay on the line', async () => {
    const user = userEvent.setup();
    const register = fakeRegister('/api/bus-routes', [NORTH]);
    const removed: string[] = [];
    fakeSchoolApi({
      ...register.routes,
      '/api/bus-routes/b1/stops/st1': (url, init) => {
        removed.push(`${init?.method} ${url.pathname}`);
        return NORTH;
      },
    });
    renderScreen(<RoutesSection canManage />);

    await user.click(await screen.findByRole('button', { name: 'Supprimer : Ariana' }));
    const dialog = screen.getByRole('dialog', { name: "Supprimer l'arrêt « Ariana » ?" });
    expect(dialog).toHaveTextContent(/restent sur « Ligne Nord »/);
    expect(removed).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(removed).toEqual(['DELETE /api/bus-routes/b1/stops/st1']));
  });

  it('says why when it fails, and shows the list as it now is', async () => {
    const user = userEvent.setup();
    const register = fakeRegister('/api/bus-routes', [NORTH]);
    const requested = fakeSchoolApi({
      ...register.routes,
      '/api/bus-routes/b1': () => refuse(404),
    });
    renderScreen(<RoutesSection canManage />);

    await user.click(await inMenu(user, 'Supprimer', 'Ligne Nord'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => expect(lastToast()?.variant).toBe('error'));
    expect(lastToast()?.message).not.toMatch(/status|failed/i);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const listed = requested.filter(
      (url) => url.startsWith('/api/bus-routes') && !url.includes('b1'),
    );
    await waitFor(() => expect(listed.length).toBeGreaterThan(1));
  });
});
