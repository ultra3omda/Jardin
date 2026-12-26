import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { TenantType, UserRole } from '@/lib/auth/types';

import { Welcome } from '../welcome';

function pictureFor(role: UserRole, school?: TenantType): string {
  const { container, unmount } = render(
    <Welcome title="Bonjour, Hatem." description="Lundi" role={role} school={school} />,
  );
  const address = container.querySelector('img')?.getAttribute('src') ?? '';
  unmount();
  return address;
}

describe('the welcome of the first screen', () => {
  it('greets with the title of the page', () => {
    render(<Welcome title="Bonjour, Hatem." description="Lundi" role="STAFF" school={undefined} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Bonjour, Hatem.' })).toBeVisible();
  });

  it('shows each person their own place, and the journal to those who keep one', () => {
    expect(pictureFor('SCHOOL_ADMIN', 'PRIMARY_SCHOOL')).toContain('semaine-vide');
    expect(pictureFor('PARENT', 'KINDERGARTEN')).toContain('entree-portail');
    expect(pictureFor('STAFF')).toContain('cantine-service');
    expect(pictureFor('TEACHER', 'PRIMARY_SCHOOL')).toContain('aucune-note');
    expect(pictureFor('TEACHER', 'KINDERGARTEN')).toContain('journal-en-attente');
  });
});
