import { describe, expect, it } from 'vitest';

import { currentPage } from '@/lib/nav/current-page';
import type { NavSection } from '@/lib/nav/use-menu';

const SECTIONS = [
  {
    id: 'accueil',
    label: 'Accueil',
    items: [{ id: 'dashboard', label: 'Tableau de bord', href: '/dashboard' }],
  },
  {
    id: 'scolarite',
    label: 'Scolarité',
    items: [
      { id: 'students', label: 'Élèves', href: '/students' },
      { id: 'classes', label: 'Classes', href: '/classes' },
      { id: 'notes', label: 'Notes', href: '/notes' },
      { id: 'bulletins', label: 'Bulletins', href: '/bulletins' },
    ],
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

  it('puts the marks of a class and the report card of a pupil where they are opened from', () => {
    expect(currentPage(SECTIONS, '/fr/classes/c1/grades')?.item.label).toBe('Notes');
    expect(currentPage(SECTIONS, '/ar/students/s1/bulletin')?.item.label).toBe('Bulletins');
    expect(currentPage(SECTIONS, '/fr/classes/c1')?.item.label).toBe('Classes');
    expect(currentPage(SECTIONS, '/fr/students/s1')?.item.label).toBe('Élèves');
  });
});
