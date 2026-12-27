import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { TenantType, UserRole } from '@/lib/auth/types';
import type { PartOfDay } from '@/lib/dashboard/part-of-day';

import { Welcome } from '../welcome';

const TITLE = 'Bonjour, Hatem.';

const show = (
  role: UserRole,
  school: TenantType | null = 'PRIMARY_SCHOOL',
  partOfDay: PartOfDay = 'morning',
  summary: string | null = null,
) =>
  render(
    <Welcome
      title={TITLE}
      description="Lundi"
      summary={summary}
      role={role}
      school={school}
      partOfDay={partOfDay}
    />,
  );

function pictureFor(role: UserRole, school: TenantType | null): string {
  const { container, unmount } = show(role, school);
  const address = container.querySelector('img')?.getAttribute('src') ?? '';
  unmount();
  return address;
}

describe('the welcome of the first screen', () => {
  it('greets with the title of the page', () => {
    show('STAFF');
    expect(screen.getByRole('heading', { level: 1, name: TITLE })).toBeVisible();
  });

  it('says what the day holds, once it is known', () => {
    show('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', 'morning', 'Personne ne manque.');
    expect(screen.getByText('Personne ne manque.')).toBeVisible();
  });

  it('shows the school or its pupils, never an adult who would stand for the person', () => {
    const withoutAdult = /activite-sortie|activite-art|cour-mixte/;
    const roles: UserRole[] = ['SCHOOL_ADMIN', 'STAFF', 'TEACHER', 'PARENT'];
    for (const role of roles) {
      for (const school of ['PRIMARY_SCHOOL', 'KINDERGARTEN', 'MIXED', null] as const) {
        expect(pictureFor(role, school)).toMatch(withoutAdult);
      }
    }
    expect(pictureFor('TEACHER', 'KINDERGARTEN')).toContain('activite-art');
  });

  it('takes the colours of the night in the evening', () => {
    const { container, unmount } = show('SCHOOL_ADMIN');
    expect(container.firstElementChild).not.toHaveClass('bg-night');
    unmount();

    const evening = show('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', 'evening');
    expect(evening.container.firstElementChild).toHaveClass('bg-night', 'text-on-night');
  });
});
