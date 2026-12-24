import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CardTitle } from '../card';

describe('CardTitle', () => {
  it('is a heading of the level its page needs', () => {
    render(
      <>
        <CardTitle as="h1">Connexion</CardTitle>
        <CardTitle>Dernières absences</CardTitle>
      </>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Connexion' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Dernières absences' })).toBeVisible();
  });
});
