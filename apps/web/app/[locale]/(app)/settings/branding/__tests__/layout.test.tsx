import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { frenchTab } from '@/lib/api/__tests__/fake-school-routes';

import EstablishmentLayout from '../../establishment/layout';
import BrandingLayout from '../layout';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

afterEach(closeSchool);

describe.each([
  ['Établissement', EstablishmentLayout],
  ['Apparence de votre école', BrandingLayout],
])('The page « %s »', (title, Layout) => {
  /** Stands for the page, which asks the API for things the platform is refused. */
  const page = vi.fn(() => <p>La page de l’école</p>);
  const Page = () => page();

  afterEach(() => page.mockClear());

  const open = () => render(<Layout>{<Page />}</Layout>, { wrapper: frenchTab() });

  it('is open to the direction of the school', () => {
    signIn('SCHOOL_ADMIN');
    open();
    expect(screen.getByText('La page de l’école')).toBeInTheDocument();
  });

  it('tells the platform that it belongs to a school, and asks the API for nothing', () => {
    signIn('SUPER_ADMIN');
    open();

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByText("Cette page est celle d'une école")).toBeInTheDocument();
    expect(page).not.toHaveBeenCalled();
  });

  it('is not shown to the others', () => {
    signIn('TEACHER');
    open();
    expect(page).not.toHaveBeenCalled();
  });
});
