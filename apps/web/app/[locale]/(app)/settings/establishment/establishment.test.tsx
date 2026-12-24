import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab, inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';

import EstablishmentPage from './page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const openPage = () => render(<EstablishmentPage />, { wrapper: frenchTab() });

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe('the page of the establishment', () => {
  it.each([
    ['PRIMARY_SCHOOL', 'École primaire'],
    ['KINDERGARTEN', 'Jardin d’enfants'],
    ['MIXED', 'Jardin d’enfants et école primaire'],
  ] as const)('says what a %s is in words', (type, words) => {
    inSchoolOf(type);
    openPage();

    expect(screen.getByText(words)).toBeVisible();
    expect(screen.queryByText(type)).not.toBeInTheDocument();
  });

  it('opens with what the session knows, and says who is signed in', () => {
    const asked = fakeSchoolRoutes({});
    inSchoolOf('PRIMARY_SCHOOL');
    openPage();

    expect(screen.getByText('École du test')).toBeVisible();
    expect(screen.getByText('user-SCHOOL_ADMIN@school.test')).toBeVisible();
    expect(screen.getByText('Administrateur')).toBeVisible();
    expect(asked).toEqual([]);
  });

  it('leads to the only page where the look is changed', () => {
    inSchoolOf('PRIMARY_SCHOOL');
    openPage();

    expect(screen.getByRole('link', { name: 'Changer l’apparence' })).toHaveAttribute(
      'href',
      '/settings/branding',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
