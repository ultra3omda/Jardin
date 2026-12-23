import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
import type { UserRole } from '@/lib/auth/types';
import BulletinsPage from '../page';

const LINA = pupil('s1', 'Lina', 'Ben Ali', 'c1');
const ADAM = pupil('s2', 'Adam', 'Mansour', 'c1');
const ELYES = pupil('s3', 'Élyes', 'Zouari', 'c2');
const wholeSchool = () => ({ items: [LINA, ADAM, ELYES], total: 3 });
const ISSUED = { id: 'b1', pdfUrl: null, generatedAt: '2026-12-15T10:00:00.000Z' };

const statusPath = (studentId: string) => `/api/bulletins/${studentId}/p1/latest`;

function schoolWith(overrides: Record<string, () => unknown> = {}) {
  return {
    '/api/students/directory': wholeSchool,
    '/api/students': paginatedStudents([LINA, ADAM, ELYES]),
    '/api/classes': () => ({
      items: [
        { id: 'c1', name: 'CP-A', schoolYear: '2026-2027' },
        { id: 'c2', name: 'CP-B', schoolYear: '2026-2027' },
      ],
      total: 2,
    }),
    '/api/grade-periods': () => ({
      items: [{ id: 'p1', name: 'Trimestre 1', schoolYear: '2026-2027', isClosed: false }],
      total: 1,
    }),
    [statusPath('s1')]: () => ISSUED,
    [statusPath('s2')]: () => null,
    [statusPath('s3')]: () => ISSUED,
    ...overrides,
  };
}

async function openClass(name: RegExp) {
  const user = userEvent.setup();
  render(<BulletinsPage />, { wrapper: browserTab() });
  await screen.findByRole('option', { name });
  await user.selectOptions(screen.getByLabelText('Classe'), screen.getByRole('option', { name }));
  return user;
}

/** Waits for a row to be there: the page shows a skeleton again while it reads the statuses. */
async function seesRow(name: RegExp) {
  await waitFor(() => expect(screen.getByRole('row', { name })).toBeInTheDocument());
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe('Bulletins', () => {
  it.each<UserRole>(['SCHOOL_ADMIN', 'TEACHER', 'STAFF'])(
    'shows %s the pupils of the chosen class and which report cards exist',
    async (role) => {
      signIn(role);
      fakeSchoolApi(schoolWith());

      await openClass(/CP-A/);

      await seesRow(/Ben Ali Lina Classe c1 Généré ✓/);
      await seesRow(/Mansour Adam .* Non généré/);
      expect(screen.queryByText(/Zouari/)).not.toBeInTheDocument();
    },
  );

  it('asks for the report cards of the chosen class only, never of the whole school', async () => {
    const requested = fakeSchoolApi(schoolWith());
    const statuses = () => requested.filter((path) => path.startsWith('/api/bulletins/'));

    const user = await openClass(/CP-A/);
    await seesRow(/Ben Ali Lina .* Généré ✓/);
    expect(statuses()).toEqual([statusPath('s1'), statusPath('s2')]);

    await user.selectOptions(screen.getByLabelText('Classe'), 'c2');
    await seesRow(/Zouari Élyes .* Généré ✓/);
    expect(statuses().slice(2)).toEqual([statusPath('s3')]);
  });

  it('invites to choose a class first', async () => {
    const requested = fakeSchoolApi(schoolWith());
    render(<BulletinsPage />, { wrapper: browserTab() });

    expect(await screen.findByText('Choisissez une classe')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Générer tous' })).toBeDisabled();
    expect(requested.filter((path) => path.startsWith('/api/students'))).toEqual([]);
  });

  it('ignores a late answer about the class that was left', async () => {
    let answerForCpA: (value: unknown) => void = () => undefined;
    const slow = new Promise((resolve) => (answerForCpA = resolve));
    fakeSchoolApi(schoolWith({ [statusPath('s1')]: () => slow }));

    const user = await openClass(/CP-A/);
    await user.selectOptions(screen.getByLabelText('Classe'), 'c2');
    await seesRow(/Zouari Élyes .* Généré ✓/);
    await act(async () => answerForCpA(ISSUED));

    await seesRow(/Zouari Élyes .* Généré ✓/);
  });

  it('says so when the pupils cannot be loaded, and recovers on retry', async () => {
    let isDown = true;
    fakeSchoolApi(
      schoolWith({ '/api/students/directory': () => (isDown ? refuse(503) : wholeSchool()) }),
    );
    const user = await openClass(/CP-A/);
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger');

    isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    await seesRow(/Ben Ali Lina/);
  });

  it('keeps showing a parent their own children, without a class to choose', async () => {
    signIn('PARENT');
    const requested = fakeSchoolApi(
      schoolWith({
        '/api/students/my-children': () => [{ ...LINA, className: 'CP-A', classLevel: 'CP' }],
      }),
    );

    render(<BulletinsPage />, { wrapper: browserTab() });

    await seesRow(/Ben Ali Lina CP-A/);
    expect(screen.queryByLabelText('Classe')).not.toBeInTheDocument();
    expect(requested).not.toContain('/api/students/directory');
    expect(requested).not.toContain('/api/classes');
  });
});
