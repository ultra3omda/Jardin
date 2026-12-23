import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  browserTab,
  fakeSchoolApi,
  paginatedStudents,
  pupil,
  refuse,
  signIn,
  signOut,
} from '@/lib/api/__tests__/fake-school-api';
import { ObservationsClient } from '../observations-client';

const LINA = pupil('s1', 'Lina', 'Ben Ali', 'c1');
const ELYES = pupil('s2', 'Élyes', 'Zouari', 'c2');

function observation(id: string, studentId: string) {
  return {
    id,
    studentId,
    category: 'LANGAGE',
    title: `Observation ${id}`,
    content: 'Texte',
    observedAt: '2026-12-01T09:00:00.000Z',
    visibleToParent: false,
    authorId: 'u1',
    media: [],
  };
}

function schoolWith(pupils: () => unknown, observations: unknown[] = []) {
  return {
    '/api/students/directory': pupils,
    '/api/students': paginatedStudents([LINA, ELYES]),
    '/api/classes': () => ({
      items: [
        { id: 'c1', name: 'CP-A' },
        { id: 'c2', name: 'CP-B' },
      ],
      total: 2,
    }),
    '/api/observations': (_url: URL, init?: RequestInit) =>
      init?.method === 'POST' ? observation('new', 's2') : observations,
  };
}

const wholeSchool = () => ({ items: [LINA, ELYES], total: 2 });

beforeEach(() => signIn('TEACHER'));
afterEach(() => {
  signOut();
  vi.unstubAllGlobals();
});

describe('Observations', () => {
  it('lets a teacher record an observation for any pupil of the school', async () => {
    fakeSchoolApi(schoolWith(wholeSchool));
    const user = userEvent.setup();
    render(<ObservationsClient />, { wrapper: browserTab() });

    await user.click(screen.getByRole('button', { name: '+ Nouvelle observation' }));
    const dialog = within(screen.getByRole('dialog'));
    await dialog.findByRole('option', { name: 'Élyes Zouari' });
    await user.selectOptions(dialog.getByLabelText(/Élève/), 'Élyes Zouari');
    await user.type(dialog.getByLabelText(/Titre/), 'Langage');
    await user.type(dialog.getByLabelText(/^Observation/), 'Raconte une histoire');
    await user.click(dialog.getByRole('button', { name: "Créer l'observation" }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const post = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({ studentId: 's2' });
  });

  it('ticks the pupils of the chosen class for a group observation', async () => {
    fakeSchoolApi(schoolWith(wholeSchool));
    const user = userEvent.setup();
    render(<ObservationsClient />, { wrapper: browserTab() });

    await user.click(screen.getByRole('button', { name: '+ Nouvelle observation' }));
    const dialog = within(screen.getByRole('dialog'));
    await dialog.findByRole('option', { name: 'Lina Ben Ali' });
    await user.click(dialog.getByRole('button', { name: 'Plusieurs élèves' }));
    await user.selectOptions(dialog.getByLabelText(/Classe/), 'CP-A');

    expect(dialog.getByRole('checkbox', { name: 'Lina Ben Ali' })).toBeChecked();
    expect(dialog.queryByRole('checkbox', { name: 'Élyes Zouari' })).not.toBeInTheDocument();
  });

  it('shows who each observation is about, never a technical id', async () => {
    fakeSchoolApi(schoolWith(wholeSchool, [observation('o1', 's1'), observation('o2', 'left')]));
    render(<ObservationsClient />, { wrapper: browserTab() });

    expect(await screen.findByRole('cell', { name: 'Lina Ben Ali' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Ancien élève' })).toBeInTheDocument();
    expect(screen.queryByText('left')).not.toBeInTheDocument();
  });

  it('says the pupils could not be loaded, and offers to try again', async () => {
    let isDown = true;
    fakeSchoolApi(schoolWith(() => (isDown ? refuse(503) : wholeSchool())));
    const user = userEvent.setup();
    render(<ObservationsClient />, { wrapper: browserTab() });

    await user.click(screen.getByRole('button', { name: '+ Nouvelle observation' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Impossible de charger les élèves.');

    isDown = false;
    await user.click(dialog.getByRole('button', { name: 'Réessayer' }));
    expect(await dialog.findByRole('option', { name: 'Lina Ben Ali' })).toBeInTheDocument();
  });
});
