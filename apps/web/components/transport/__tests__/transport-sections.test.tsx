import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { BusRoute } from '@/lib/api/transport';
import { useToastStore } from '@/lib/ui/use-toast';
import fr from '@/messages/fr/index';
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
  it('erases the return time and the number of seats of a line', async () => {
    const { user, writes } = openLines();
    await user.click(await screen.findByRole('button', { name: /^Modifier/ }));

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
