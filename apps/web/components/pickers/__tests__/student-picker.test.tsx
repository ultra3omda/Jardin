import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  browserTab,
  closeSchool,
  fakeSchoolApi,
  paginatedStudents,
  pupil,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { StudentPicker } from '../student-picker';

const LINA = pupil('s1', 'Lina', 'Ben Ali', 'c1');
const ELYES = pupil('s2', 'Élyes', 'Zouari', 'c2');
const FORMER = { id: 'left', firstName: 'Sami', lastName: 'Trabelsi', status: 'ALUMNI' };

function schoolWith(pupils: () => unknown = () => ({ items: [LINA, ELYES], total: 2 })) {
  return {
    '/api/students/directory': pupils,
    // Like the real list: a full name matches nothing, first and last names are separate columns.
    '/api/students': paginatedStudents([]),
    '/api/students/left': () => FORMER,
  };
}

function renderPicker(initial = '') {
  function Form() {
    const [value, setValue] = useState(initial);
    return (
      <>
        <label htmlFor="student">Élève</label>
        <StudentPicker id="student" value={value} onChange={setValue} aria-describedby="help" />
        <p id="help">L&apos;enfant concerné.</p>
        <output data-testid="chosen">{value}</output>
      </>
    );
  }
  render(<Form />, { wrapper: browserTab() });
  return userEvent.setup();
}

const field = () => screen.getByRole('combobox', { name: 'Élève' });
const searchBox = () => screen.getByRole('combobox', { name: 'Rechercher un élève' });

async function type(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.click(field());
  await user.type(searchBox(), text);
}

beforeEach(() => signIn('TEACHER'));
afterEach(closeSchool);

describe('StudentPicker', () => {
  it('is a labelled combobox that asks for two letters before it searches', async () => {
    fakeSchoolApi(schoolWith());
    const user = renderPicker();
    expect(field()).toHaveAccessibleDescription("L'enfant concerné.");
    expect(field()).toHaveTextContent('Rechercher un élève…');

    await user.click(field());

    expect(searchBox()).toHaveFocus();
    expect(screen.getByText('Saisissez au moins 2 caractères.')).toBeInTheDocument();
  });

  it('finds a pupil by first and last name, in any order and without accents', async () => {
    fakeSchoolApi(schoolWith());
    const user = renderPicker();

    await type(user, 'zouari elyes');
    await user.click(await screen.findByRole('option', { name: 'Élyes Zouari Classe c2' }));

    expect(screen.getByTestId('chosen')).toHaveTextContent('s2');
    expect(field()).toHaveTextContent('Élyes Zouari');
  });

  it('does not ask the server for every letter typed', async () => {
    const requested = fakeSchoolApi(schoolWith());
    const user = renderPicker();

    await type(user, 'lina ben');
    await screen.findByRole('option', { name: /Lina Ben Ali/ });

    expect(requested).toEqual(['/api/students/directory']);
  });

  it('says that nobody matches', async () => {
    fakeSchoolApi(schoolWith());
    const user = renderPicker();

    await type(user, 'xyz');

    expect(await screen.findByText('Aucun élève pour « xyz ».')).toBeInTheDocument();
  });

  it('does not present a failure as an absence of pupils, and recovers on retry', async () => {
    let isDown = true;
    fakeSchoolApi(schoolWith(() => (isDown ? refuse(503) : { items: [LINA], total: 1 })));
    const user = renderPicker();
    await type(user, 'lina');
    expect(await screen.findByText('Impossible de charger les élèves.')).toBeInTheDocument();

    isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('option', { name: /Lina Ben Ali/ })).toBeInTheDocument();
    expect(searchBox()).toHaveFocus();
  });

  it('still names the selected pupil once they have left the school', async () => {
    fakeSchoolApi(schoolWith());
    renderPicker('left');

    expect(await screen.findByText('Sami Trabelsi')).toBeInTheDocument();
  });
});
