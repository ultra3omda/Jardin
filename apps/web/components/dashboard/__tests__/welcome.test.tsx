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

  it('shows each person the place where they spend their day', () => {
    expect(pictureFor('SCHOOL_ADMIN', 'PRIMARY_SCHOOL')).toContain('scene-direction');
    expect(pictureFor('PARENT', 'KINDERGARTEN')).toContain('soir-parents');
    expect(pictureFor('STAFF')).toContain('accueil-journee');
    expect(pictureFor('TEACHER', 'PRIMARY_SCHOOL')).toContain('scene-classe');
    expect(pictureFor('TEACHER', 'KINDERGARTEN')).toContain('jardin-enfants');
  });
});
