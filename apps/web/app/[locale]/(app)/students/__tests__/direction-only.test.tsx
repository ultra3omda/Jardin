import { render, screen, waitFor } from '@testing-library/react';
import { act } from 'react-dom/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab } from '@/lib/api/__tests__/fake-school-routes';
import type { UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import BulkImportPage from '../bulk-import/page';
import NewStudentPage from '../new/page';
import { StudentsHeader } from '../students-header';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const NOT_THE_DIRECTION: UserRole[] = ['STAFF', 'TEACHER', 'PARENT'];
const emptySchool = () =>
  fakeSchoolRoutes({
    'GET /api/classes': () => ({ items: [], total: 0 }),
    'GET /api/parents': () => ({ items: [], total: 0 }),
  });

afterEach(closeSchool);

describe('Enrolling pupils', () => {
  it('is offered to the direction', () => {
    signIn('SCHOOL_ADMIN');
    render(<StudentsHeader />, { wrapper: frenchTab() });

    expect(screen.getByRole('link', { name: '+ Nouvel élève' })).toHaveAttribute(
      'href',
      '/students/new',
    );
    expect(screen.getByRole('link', { name: 'Importer un fichier' })).toHaveAttribute(
      'href',
      '/students/bulk-import',
    );
  });

  it.each(NOT_THE_DIRECTION)('is not offered to %s, whom the API would refuse', (role) => {
    signIn(role);
    render(<StudentsHeader />, { wrapper: frenchTab() });

    expect(screen.getByRole('heading', { name: 'Élèves' })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it.each([
    ['the creation form', NewStudentPage],
    ['the import', BulkImportPage],
  ])('says so at once to staff who open %s, without asking the API for anything', (_, Page) => {
    signIn('STAFF');
    const sent = emptySchool();
    render(<Page />, { wrapper: frenchTab() });

    expect(screen.getByText(/Accès non autorisé/)).toBeInTheDocument();
    expect(document.querySelector('form')).toBeNull();
    expect(sent).toEqual([]);
  });

  it('does not refuse the direction while the session is being read again', async () => {
    emptySchool();
    useAuthStore.setState({ isHydrated: false, user: null, accessToken: null });
    render(<NewStudentPage />, { wrapper: frenchTab() });
    expect(screen.queryByText(/Accès non autorisé/)).not.toBeInTheDocument();

    act(() => signIn('SCHOOL_ADMIN'));

    await waitFor(() => expect(screen.getByLabelText(/Prénom/)).toBeInTheDocument());
  });
});
