import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DishesClient } from '@/app/[locale]/(app)/canteen/dishes/dishes-client';
import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { MenusSection } from '@/components/canteen/menus-section';
import { HealthRecordsSection } from '@/components/health/health-records-section';
import { InfirmaryVisitsSection } from '@/components/health/infirmary-visits-section';
import { VaccinationsSection } from '@/components/health/vaccinations-section';
import { DrillsSection } from '@/components/security/drills-section';
import { IncidentsSection } from '@/components/security/incidents-section';
import { VisitorsSection } from '@/components/security/visitors-section';
import { RoutesSection } from '@/components/transport/routes-section';
import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';

const LINA = { studentId: 's1', studentName: 'Lina Ben Ali' };
const AT = '2026-12-23T08:30:00.000Z';

interface Correction {
  what: string;
  path: string;
  /** As it was when the form was opened. */
  entry: Record<string, unknown> & { id: string };
  section: JSX.Element;
  typed: [field: string, text: string];
  sent: Record<string, unknown>;
}

const CORRECTIONS: Correction[] = [
  {
    what: 'a health record',
    path: '/api/health-records',
    entry: { id: 'h1', ...LINA, allergies: null, bloodType: 'O+', doctorName: 'Dr Ayari' },
    section: <HealthRecordsSection canManage />,
    typed: ['Téléphone du médecin', '+216 70 000 001'],
    sent: { doctorPhone: '+216 70 000 001' },
  },
  {
    what: 'an infirmary visit',
    path: '/api/infirmary-visits',
    entry: {
      id: 'v1',
      ...LINA,
      visitedAt: AT,
      reason: 'Fièvre',
      treatment: null,
      temperature: 38.5,
      outcome: 'SENT_HOME',
    },
    section: <InfirmaryVisitsSection canManage />,
    typed: ['Soin apporté', 'Paracétamol'],
    sent: { treatment: 'Paracétamol' },
  },
  {
    what: 'a vaccination',
    path: '/api/vaccinations',
    entry: { id: 'x1', ...LINA, vaccineName: 'DTP', administeredAt: '2026-01-05', notes: null },
    section: <VaccinationsSection canManage />,
    typed: ['Prochain rappel', '2027-01-05'],
    sent: { nextDueAt: '2027-01-05' },
  },
  {
    what: 'a diet',
    path: '/api/meal-plans',
    entry: { id: 'm1', ...LINA, regime: 'VEGETARIAN', allergies: null, active: true, notes: null },
    section: <MealPlansSection canManage />,
    typed: ['Notes', 'Mange peu'],
    sent: { notes: 'Mange peu' },
  },
  {
    what: 'the menu of a day',
    path: '/api/canteen-menus',
    entry: {
      id: 'j1',
      date: '2026-12-24',
      main: 'Couscous',
      dishes: [{ id: 'd1', name: 'Couscous royal', allergens: ['gluten'] }],
      allergens: ['gluten'],
    },
    section: <MenusSection canManage />,
    typed: ['Dessert', 'Fruit'],
    sent: { dessert: 'Fruit' },
  },
  {
    what: 'a bus line',
    path: '/api/bus-routes',
    entry: {
      id: 'b1',
      name: 'Ligne Nord',
      driverName: 'M. Ferchichi',
      driverPhone: null,
      vehiclePlate: null,
      departureTime: '07:15',
      returnTime: '16:30',
      status: 'ACTIVE',
      capacity: 20,
      stops: [],
      assignmentCount: 0,
    },
    section: <RoutesSection canManage />,
    typed: ['Téléphone du chauffeur', '+216 20 000 003'],
    sent: { driverPhone: '+216 20 000 003' },
  },
  {
    what: 'a visitor',
    path: '/api/visitor-logs',
    entry: { id: 'p1', visitorName: 'Mme Gharbi', reason: null, checkInAt: AT, badgeNumber: null },
    section: <VisitorsSection />,
    typed: ['Badge', '12'],
    sent: { badgeNumber: '12' },
  },
  {
    what: 'an incident',
    path: '/api/security-incidents',
    entry: {
      id: 'i1',
      type: 'THEFT',
      severity: 'LOW',
      location: null,
      occurredAt: AT,
      description: 'Un vélo a disparu.',
      status: 'OPEN',
    },
    section: <IncidentsSection />,
    typed: ['Lieu', 'Cour'],
    sent: { location: 'Cour' },
  },
  {
    what: 'a drill',
    path: '/api/safety-drills',
    entry: { id: 'd1', type: 'FIRE', conductedAt: AT, durationMin: 12, notes: null },
    section: <DrillsSection />,
    typed: ['Notes', 'Tout le monde est sorti.'],
    sent: { notes: 'Tout le monde est sorti.' },
  },
];

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe('Correcting an entry of the care and safety registers', () => {
  it.each(CORRECTIONS)(
    'sends only what was changed in $what: a colleague may have written the rest meanwhile',
    async ({ path, entry, section, typed: [field, text], sent }) => {
      const user = userEvent.setup();
      const register = fakeRegister(path, [entry]);
      fakeSchoolApi({ '/api/canteen/dishes': () => [], ...register.routes });
      renderScreen(section);

      await user.click(await screen.findByRole('button', { name: /^Modifier/ }));
      const form = within(screen.getByRole('dialog'));
      fireEvent.change(form.getByLabelText(field), { target: { value: text } });
      await user.click(form.getByRole('button', { name: 'Enregistrer' }));

      await waitFor(() => expect(register.writes).toHaveLength(1));
      expect(register.writes[0]).toEqual({
        method: 'PATCH',
        path: `${path}/${entry.id}`,
        body: sent,
      });
    },
  );

  it('does the same for a dish, whose allergens the kitchen compares', async () => {
    const user = userEvent.setup();
    const dish = {
      id: 'd1',
      name: 'Couscous',
      ingredients: ['semoule'],
      allergens: [],
      active: true,
    };
    const writes: unknown[] = [];
    fakeSchoolApi({
      '/api/canteen/dishes': () => [dish],
      '/api/canteen/dishes/d1': (_url, init) => {
        writes.push(JSON.parse(String(init?.body)));
        return dish;
      },
    });
    renderScreen(<DishesClient />);

    await user.click(await screen.findByRole('button', { name: /^Modifier/ }));
    const form = within(screen.getByRole('dialog'));
    fireEvent.change(form.getByLabelText('Nom du plat'), { target: { value: 'Couscous royal' } });
    await user.click(form.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toEqual([{ name: 'Couscous royal' }]));
  });
});
