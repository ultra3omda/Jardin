import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import {
  closeSchool,
  fakeSchoolApi,
  pupil,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { BusRoute } from '@/lib/api/transport';
import { inMenu } from '@/lib/test-utils/row-menu';
import { useToastStore } from '@/lib/ui/use-toast';
import fr from '@/messages/fr/index';
import { AssignmentsSection } from '../assignments-section';
import { RoutesSection } from '../routes-section';

const NORTH: BusRoute = {
  id: 'b1',
  name: 'Ligne Nord',
  driverName: null,
  driverPhone: null,
  vehiclePlate: null,
  departureTime: '07:15',
  returnTime: '16:30',
  status: 'ACTIVE',
  capacity: 20,
  // The second stop of the line was removed.
  stops: [
    { id: 'st1', name: 'Ariana', order: 0, pickupTime: '07:20' },
    { id: 'st3', name: 'Menzah', order: 2, pickupTime: null },
  ],
  assignmentCount: 3,
  createdAt: '',
  updatedAt: '',
};

const STOPS = '/api/bus-routes/b1/stops';

function openLines(answerToStop: () => unknown = () => NORTH) {
  const register = fakeRegister('/api/bus-routes', [NORTH]);
  const stops: unknown[] = [];
  fakeSchoolApi({
    ...register.routes,
    [STOPS]: (_, init) => {
      stops.push(JSON.parse(String(init?.body)));
      return answerToStop();
    },
  });
  renderScreen(<RoutesSection canManage />);
  return { user: userEvent.setup(), writes: register.writes, stops };
}

beforeEach(() => signIn('STAFF'));
afterEach(() => {
  useToastStore.setState({ toasts: [] });
  closeSchool();
});

describe('Lignes de bus', () => {
  it('keeps the plate in the order of its own letters, on an Arabic page too', async () => {
    const line = { ...NORTH, vehiclePlate: '247 TU 1234' };
    fakeSchoolApi(fakeRegister('/api/bus-routes', [line]).routes);
    renderScreen(<RoutesSection canManage />);
    expect((await screen.findByText('247 TU 1234')).tagName).toBe('BDI');

    await userEvent.click(await inMenu(userEvent, 'Modifier'));
    expect(screen.getByLabelText('Immatriculation')).toHaveAttribute('dir', 'auto');
  });

  it('erases the return time and the number of seats of a line', async () => {
    const { user, writes } = openLines();
    await user.click(await inMenu(user, 'Modifier'));

    fireEvent.change(screen.getByLabelText('Retour'), { target: { value: '' } });
    await user.clear(screen.getByLabelText('Capacité (places)'));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({
      method: 'PATCH',
      body: { returnTime: null, capacity: null },
    });
  });

  it('adds a stop after the last one, from named fields and with the Enter key', async () => {
    const { user, stops } = openLines();
    await user.click(await screen.findByRole('button', { name: 'Ajouter un arrêt : Ligne Nord' }));

    fireEvent.change(screen.getByLabelText('Heure de passage'), { target: { value: '07:40' } });
    await user.type(screen.getByLabelText("Nom de l'arrêt"), ' Ariana Centre {Enter}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(stops).toEqual([{ name: 'Ariana Centre', order: 3, pickupTime: '07:40' }]);
  });

  it('asks for the name of a stop, and says in the window why it is refused', async () => {
    const { user, stops } = openLines(() => refuse(503));
    await user.click(await screen.findByRole('button', { name: 'Ajouter un arrêt : Ligne Nord' }));

    await user.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ce champ est obligatoire.');
    expect(stops).toEqual([]);

    await user.type(screen.getByLabelText("Nom de l'arrêt"), 'Ariana Centre');
    await user.click(screen.getByRole('button', { name: 'Ajouter' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(fr.errors.status.unavailable),
    );
    expect(useToastStore.getState().toasts).toEqual([]);
    expect(screen.getByLabelText("Nom de l'arrêt")).toHaveValue('Ariana Centre');
  });
});

describe('Affecter un élève à une ligne', () => {
  const SOUTH: BusRoute = { ...NORTH, id: 'b2', name: 'Ligne Sud', stops: [] };

  function openAssignments(lines: () => unknown) {
    const register = fakeRegister('/api/transport-assignments', []);
    fakeSchoolApi({
      ...register.routes,
      '/api/bus-routes': lines,
      '/api/students/directory': () => ({ items: [pupil('s1', 'Lina', 'Ben Ali')], total: 1 }),
    });
    renderScreen(<AssignmentsSection canManage />);
    return { user: userEvent.setup(), writes: register.writes };
  }

  const openForm = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click((await screen.findAllByRole('button', { name: 'Affecter un élève' }))[0]!);

  it('forgets the stop of a line when another one is chosen', async () => {
    const { user, writes } = openAssignments(() => ({ items: [NORTH, SOUTH], total: 2 }));
    await openForm(user);
    await user.click(await screen.findByRole('combobox', { name: 'Élève' }));
    await user.type(screen.getByRole('combobox', { name: 'Rechercher un élève' }), 'Lina');
    await user.click(await screen.findByRole('option', { name: /Lina Ben Ali/ }));
    await user.selectOptions(screen.getByLabelText('Ligne'), 'Ligne Nord');
    await user.selectOptions(screen.getByLabelText('Arrêt'), 'Menzah');

    await user.selectOptions(screen.getByLabelText('Ligne'), 'Ligne Sud');
    await user.click(screen.getByRole('button', { name: 'Affecter' }));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.body).toEqual({ studentId: 's1', routeId: 'b2', direction: 'BOTH' });
  });

  it('says that the lines are missing instead of offering none, and reads them again', async () => {
    let isDown = true;
    const { user } = openAssignments(() =>
      isDown ? refuse(503) : { items: [NORTH, SOUTH], total: 2 },
    );
    await openForm(user);

    expect(await screen.findByText('Impossible de charger les lignes.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Ligne')).toBeNull();

    isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('option', { name: 'Ligne Nord' })).toBeInTheDocument();
  });
});
