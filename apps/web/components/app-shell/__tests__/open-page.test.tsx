import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';
import type { Locale } from '@/i18n';
import type { TenantType, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { inLocale, latinWords } from '@/lib/test-utils/in-locale';

import { OpenPage } from '../open-page';

const page = vi.hoisted(() => ({ pathname: '' }));
vi.mock('next/navigation', () => ({ usePathname: () => page.pathname }));
vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const CONTENT = 'La page demandée';

function ask(
  role: UserRole,
  address: string,
  school: TenantType = 'PRIMARY_SCHOOL',
  locale: Locale = 'fr',
) {
  signIn(role);
  inSchoolOf(school);
  page.pathname = address;
  render(inLocale(<OpenPage>{CONTENT}</OpenPage>, locale));
}

function askWithoutSchool(role: UserRole, address: string) {
  signIn(role);
  useAuthStore.setState({ tenant: null });
  page.pathname = address;
  render(<OpenPage>{CONTENT}</OpenPage>);
}

afterEach(closeSchool);

describe('The page that was asked for', () => {
  it('is shown to those it is made for', () => {
    ask('SCHOOL_ADMIN', '/fr/parents');

    expect(screen.getByText(CONTENT)).toBeInTheDocument();
    expect(screen.queryByText(/réservée/)).not.toBeInTheDocument();
  });

  it.each<[string, UserRole, string, string]>([
    ['/fr/parents', 'TEACHER', 'Parents', 'réservée à la direction.'],
    ['/fr/security', 'PARENT', 'Sécurité', 'réservée à la direction et au personnel.'],
    [
      '/fr/homework',
      'STAFF',
      'Devoirs',
      'réservée à la direction, aux enseignants et aux parents.',
    ],
    [
      '/fr/commercial',
      'PARENT',
      'Organisations',
      "réservée à l'administration de Klasso et aux commerciaux.",
    ],
  ])('says whose %s is to a %s, and opens nothing', (address, role, title, whose) => {
    ask(role, address);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title);
    expect(document.body).toHaveTextContent(`Cette page est ${whose}`);
    expect(screen.getByRole('link', { name: 'tableau de bord' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    expect(screen.queryByText(CONTENT)).not.toBeInTheDocument();
  });

  it('says it in the words of a nursery', () => {
    ask('PARENT', '/fr/students', 'KINDERGARTEN');

    expect(screen.getByRole('heading', { level: 1, name: 'Enfants' })).toBeInTheDocument();
    expect(document.body).toHaveTextContent('à la direction, aux animateurs et au personnel');
  });

  it('says to a nursery that the page is one of the primary schools', () => {
    ask('SCHOOL_ADMIN', '/fr/bulletins', 'KINDERGARTEN');

    expect(document.body).toHaveTextContent("Un jardin d'enfants n'utilise pas cette page.");
    expect(screen.queryByText(CONTENT)).not.toBeInTheDocument();
  });

  it.each(['SCHOOL_ADMIN', 'TEACHER', 'PARENT'] as const)(
    'opens to a %s the journal of a primary school, which is written on the phone',
    (role) => {
      ask(role, '/fr/journal', 'PRIMARY_SCHOOL');

      expect(screen.getByText(CONTENT)).toBeInTheDocument();
    },
  );

  it.each([
    ['SUPER_ADMIN', '/admin/tenants'],
    ['COMMERCIAL', '/commercial'],
  ] as const)('leads a %s, who has no school, to the list of schools', (role, schools) => {
    askWithoutSchool(role, '/fr/messages');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent("celle d'une école");
    expect(screen.getByRole('link', { name: 'Voir les écoles' })).toHaveAttribute('href', schools);
    expect(screen.queryByText(CONTENT)).not.toBeInTheDocument();
  });

  it.each([
    ['fr', 'Cette page est réservée à la direction, aux enseignants et au personnel.'],
    ['en', 'This page is for the school management, the teachers and the staff only.'],
    ['es', 'Esta página está reservada a la dirección, a los profesores y al personal.'],
    ['ar', 'هذه الصفحة مخصّصة للإدارة وللمعلّمين وللموظفين.'],
  ] as const)('is refused in the language of the page: %s', (locale, whose) => {
    ask('PARENT', `/${locale}/classes`, 'PRIMARY_SCHOOL', locale);

    expect(document.body).toHaveTextContent(whose);
    if (locale === 'ar') expect(latinWords(document.body)).toEqual([]);
  });
});
