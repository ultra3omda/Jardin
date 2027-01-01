import { render, screen, within } from '@testing-library/react';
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
    ['KINDERGARTEN', "Jardin d'enfants"],
    ['MIXED', "Jardin d'enfants et école primaire"],
  ] as const)('says what a %s is in words', (type, words) => {
    inSchoolOf(type);
    openPage();

    expect(screen.getByText(words)).toBeVisible();
    expect(screen.queryByText(type)).not.toBeInTheDocument();
  });

  it('opens with what the session knows, asks only for what the papers say of it', () => {
    const asked = fakeSchoolRoutes({});
    inSchoolOf('PRIMARY_SCHOOL');
    openPage();

    expect(screen.getByText('École du test')).toBeVisible();
    expect(screen.getByText('user-SCHOOL_ADMIN@school.test')).toBeVisible();
    expect(screen.getByText('Direction')).toBeVisible();
    expect(asked.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /api/admin/tenant/contact',
      'GET /api/hr/employer',
    ]);
  });

  it('gives what the families and the team need to sign in', () => {
    inSchoolOf('PRIMARY_SCHOOL');
    openPage();

    const addresses = within(screen.getByRole('region', { name: 'Adresses à communiquer' }));
    expect(addresses.getByLabelText('Page de connexion')).toHaveValue(
      'https://klasso.tn/t/ecole-du-test/login',
    );
    expect(addresses.getByLabelText('Application mobile')).toHaveAccessibleDescription(
      /code de l'établissement : ecole-du-test/,
    );
  });

  it('leads to the only page where the look is changed', () => {
    inSchoolOf('PRIMARY_SCHOOL');
    openPage();

    expect(screen.getByRole('link', { name: "Changer l'apparence" })).toHaveAttribute(
      'href',
      '/settings/branding',
    );
  });
});
