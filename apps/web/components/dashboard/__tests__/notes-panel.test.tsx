import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderInLocale } from '@/lib/test-utils/render-in-locale';

import { NotesPanel } from '../notes-panel';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const LILIA = {
  studentName: 'Lilia Bouaziz',
  subject: 'Mathématiques',
  score: 7,
  maxScore: 10,
  date: '26/12/2026',
};

describe('the last marks', () => {
  it('are a table whose columns keep their names, even where a phone does not draw them', () => {
    renderInLocale(<NotesPanel grades={[LILIA]} isFamily={false} />, 'fr');

    const [names, mark] = within(screen.getByRole('table')).getAllByRole('row');
    expect(
      within(names)
        .getAllByRole('columnheader')
        .map((name) => name.textContent),
    ).toEqual(['Élève', 'Matière', 'Note', 'Date']);
    expect(
      within(mark)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Lilia Bouaziz', 'Mathématiques', '14,00/20', '26/12/2026']);
    // Four columns are wider than a phone, and pushed the whole page out of the screen.
    expect(mark).toHaveClass('grid-cols-[minmax(0,1fr)_auto]');
  });
});
