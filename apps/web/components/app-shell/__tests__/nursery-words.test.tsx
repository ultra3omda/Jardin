import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakeNotifications } from '@/components/notifications/__tests__/fake-notifications';
import {
  browserTab,
  closeSchool,
  fakeSchoolApi,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';

import { Topbar } from '../topbar';

function openTopbar(children: () => unknown = () => ({ items: [] })) {
  fakeSchoolApi({ ...fakeNotifications([]).routes, '/api/students': children });
  render(<Topbar onMenuClick={() => {}} isMenuOpen={false} onLogout={() => {}} />, {
    wrapper: browserTab(),
  });
}

async function searchFor(name: string) {
  await userEvent.click(screen.getByRole('button', { name: 'Rechercher une page ou un enfant' }));
  await userEvent.type(
    screen.getByRole('combobox', { name: 'Rechercher une page ou un enfant' }),
    name,
  );
}

beforeEach(() => {
  signIn('TEACHER');
  inSchoolOf('KINDERGARTEN');
});
afterEach(closeSchool);

describe('around the pages of a nursery', () => {
  it('names who teaches as the rest of the back-office does', () => {
    openTopbar();

    expect(screen.getByRole('button', { name: /Animateur/ })).toHaveTextContent('Animateur');
    expect(screen.queryByText('Enseignant')).not.toBeInTheDocument();
  });

  it('looks for children', async () => {
    openTopbar(() => ({ items: [{ id: 's1', firstName: 'Lina', lastName: 'Ben Ali' }] }));
    await searchFor('lina');

    expect(await screen.findByRole('option', { name: 'Lina Ben Ali Enfants' })).toBeInTheDocument();
  });

  it('says that the children could not be searched', async () => {
    openTopbar(() => refuse(503));
    await searchFor('lina');

    expect(
      await screen.findByText("Les enfants n'ont pas pu être recherchés."),
    ).toBeInTheDocument();
  });
});
