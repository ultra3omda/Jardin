import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PageHeader } from '@/components/ui/page-header';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { UserRole } from '@/lib/auth/types';

import { CanteenPages } from '../canteen-pages';

vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));
vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

afterEach(closeSchool);

function openAt(address: string, role: UserRole = 'SCHOOL_ADMIN') {
  signIn(role);
  goTo(address);
  renderScreen(
    <CanteenPages>
      <PageHeader title="La page ouverte" />
    </CanteenPages>,
  );
  const links = within(screen.getByRole('navigation', { name: 'Cantine' })).getAllByRole('link');
  return {
    all: links.map((link) => [link.textContent, link.getAttribute('href')]),
    open: links.filter((link) => link.hasAttribute('aria-current')).map((link) => link.textContent),
  };
}

describe('The pages of the canteen', () => {
  it('stand together under one title, each with its address', () => {
    expect(openAt('/fr/canteen').all).toEqual([
      ['Menus', '/canteen'],
      ['Réservations', '/canteen/reservations'],
      ['Plats', '/canteen/dishes'],
      ['Régimes', '/canteen?tab=diets'],
      ['Statistiques', '/canteen/stats'],
    ]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Cantine');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('La page ouverte');
  });

  it.each([
    ['/fr/canteen', 'Menus'],
    ['/fr/canteen?tab=diets', 'Régimes'],
    ['/fr/canteen/dishes', 'Plats'],
    ['/fr/canteen/stats', 'Statistiques'],
  ])('say which one is open: %s', (address, name) => {
    expect(openAt(address).open).toEqual([name]);
  });

  it.each(['PARENT', 'TEACHER'] as const)('are the menus and the diets for a %s', (role) => {
    expect(openAt('/fr/canteen', role).all.map(([name]) => name)).toEqual(['Menus', 'Régimes']);
  });
});
