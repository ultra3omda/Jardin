import { describe, expect, it } from 'vitest';

import { currentPage, pageTitle } from '@/lib/nav/current-page';
import type { NavSection } from '@/lib/nav/menu';

const SECTIONS = [
  {
    id: 'accueil',
    label: 'Accueil',
    items: [{ id: 'dashboard', label: 'Tableau de bord', href: '/dashboard' }],
  },
  {
    id: 'vieEcole',
    label: 'Vie école',
    items: [
      { id: 'canteen', label: 'Cantine', href: '/canteen' },
      { id: 'canteenDishes', label: 'Plats', href: '/canteen/dishes' },
    ],
  },
] as unknown as NavSection[];

describe('currentPage', () => {
  it('finds the entry of the page, and its section', () => {
    const page = currentPage(SECTIONS, '/fr/canteen');

    expect(page?.item.label).toBe('Cantine');
    expect(page?.section.id).toBe('vieEcole');
  });

  it('prefers the entry of the page itself to the one above it', () => {
    expect(currentPage(SECTIONS, '/fr/canteen/dishes')?.item.label).toBe('Plats');
    expect(currentPage(SECTIONS, '/fr/canteen/dishes/12')?.item.label).toBe('Plats');
    expect(currentPage(SECTIONS, '/fr/canteen/stats')?.item.label).toBe('Cantine');
  });

  it('finds nothing for a page that is not in the menu', () => {
    expect(currentPage(SECTIONS, '/fr/notifications')).toBeUndefined();
  });
});

describe('pageTitle', () => {
  it('names the page as the menu does', () => {
    expect(pageTitle(SECTIONS, '/fr/canteen/dishes')).toBe('Plats — Klasso');
  });

  it('names the pages that no menu shows', () => {
    expect(pageTitle(SECTIONS, '/ar/notifications')).toBe('Notifications — Klasso');
    expect(pageTitle(SECTIONS, '/fr/children/cm3x8')).toBe('Mon enfant — Klasso');
  });

  it('leaves the general title to an address it does not know', () => {
    expect(pageTitle(SECTIONS, '/fr/nowhere')).toBeUndefined();
  });
});
