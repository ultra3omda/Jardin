import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakeRegister } from '@/lib/api/__tests__/fake-register';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { BusRoute } from '@/lib/api/transport';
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
  stops: [{ id: 'st1', name: 'Ariana', order: 0, pickupTime: '07:20' }],
  assignmentCount: 3,
  createdAt: '',
  updatedAt: '',
};

function openLines() {
  const register = fakeRegister('/api/bus-routes', [NORTH]);
  fakeSchoolApi(register.routes);
  renderScreen(<RoutesSection canManage />);
  return { user: userEvent.setup(), writes: register.writes };
}

beforeEach(() => signIn('STAFF'));
afterEach(closeSchool);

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
});
