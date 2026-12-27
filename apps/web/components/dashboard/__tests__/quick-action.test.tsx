import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { dashboardOf } from '@/lib/dashboard/config';
import { wordsFor } from '@/lib/dashboard/__tests__/words';

import { MoreLinks, Shortcuts } from '../quick-action';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const { t } = wordsFor('PRIMARY_SCHOOL');
const actionsOf = (role: 'SCHOOL_ADMIN' | 'TEACHER' | 'PARENT') =>
  dashboardOf(role, 'PRIMARY_SCHOOL')?.actions ?? [];

describe('The shortcuts of the first screen', () => {
  it('are tiles that lead somewhere, each with its sign, and none is filled', () => {
    render(<Shortcuts actions={actionsOf('SCHOOL_ADMIN')} t={t} />);

    const shortcuts = within(screen.getByRole('navigation', { name: 'Raccourcis' }));
    expect(shortcuts.getByRole('link', { name: 'Ajouter un élève' })).toHaveAttribute(
      'href',
      '/students/new',
    );
    for (const link of shortcuts.getAllByRole('link')) {
      expect(link).toHaveClass('border-hairline', 'bg-card');
      expect(link).not.toHaveClass('bg-primary');
      expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('open the roll call of a teacher in one press: the first, and the only filled button', () => {
    render(<Shortcuts actions={actionsOf('TEACHER')} t={t} />);

    const [first, ...others] = screen.getAllByRole('link');
    expect(first).toHaveAccessibleName("Faire l'appel");
    expect(first).toHaveAttribute('href', '/absences');
    expect(first).toHaveClass('bg-primary');
    for (const other of others) expect(other).not.toHaveClass('bg-primary');
  });

  it('are 64 pixels high with a text of 16, for who holds a phone in one hand', () => {
    render(<Shortcuts actions={actionsOf('TEACHER')} t={t} />);

    for (const link of screen.getAllByRole('link'))
      expect(link).toHaveClass('min-h-16', 'text-base');
  });
});

describe('The shortcuts beside what is to be handled', () => {
  it('stand two by two on a wide screen, and four in a line under it before that', () => {
    render(<Shortcuts actions={actionsOf('SCHOOL_ADMIN')} t={t} isBeside />);
    expect(screen.getByRole('list')).toHaveClass('grid-cols-2', 'md:grid-cols-4', 'xl:grid-cols-2');
  });

  it('keep four in a line when they have the page for themselves', () => {
    render(<Shortcuts actions={actionsOf('SCHOOL_ADMIN')} t={t} />);
    expect(screen.getByRole('list')).toHaveClass('md:grid-cols-4');
    expect(screen.getByRole('list')).not.toHaveClass('xl:grid-cols-2');
  });
});

describe('Everything else, for a parent', () => {
  it('is a plain list of links, each a line of 64 pixels', () => {
    render(<MoreLinks actions={actionsOf('PARENT')} t={t} />);

    const more = within(screen.getByRole('navigation', { name: 'Tout le reste' }));
    expect(more.getByRole('link', { name: 'Emploi du temps' })).toHaveAttribute(
      'href',
      '/schedule',
    );
    for (const link of more.getAllByRole('link')) {
      expect(link).toHaveClass('min-h-16');
      expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }
  });
});
