import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Card, CardTitle, Surface } from '../card';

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

  it('is 16 pixels and semibold: the title of the page is the only large one', () => {
    render(<CardTitle>Dernières absences</CardTitle>);

    expect(screen.getByRole('heading')).toHaveClass('text-base', 'font-semibold', 'leading-6');
    expect(screen.getByRole('heading').className).not.toMatch(/text-2xl|font-display/);
  });
});

describe('Card and Surface', () => {
  it('lie on the page: a hairline, the radius of a container, no shadow', () => {
    render(
      <>
        <Card data-testid="card">Une classe</Card>
        <Surface data-testid="surface">Une facture</Surface>
      </>,
    );

    for (const id of ['card', 'surface']) {
      expect(screen.getByTestId(id)).toHaveClass('rounded-lg', 'border', 'border-hairline');
      expect(screen.getByTestId(id).className).not.toMatch(/shadow/);
    }
  });

  it('leave the margin to the parts of a Card, and give one to a Surface', () => {
    render(
      <>
        <Card data-testid="card" />
        <Surface data-testid="auto" />
        <Surface data-testid="small" padding="sm" />
        <Surface data-testid="large" padding="md" />
        <Surface data-testid="none" padding="none" />
      </>,
    );

    expect(screen.getByTestId('card').className).not.toMatch(/\bp-\d/);
    expect(screen.getByTestId('auto')).toHaveClass('p-4', 'sm:p-5');
    expect(screen.getByTestId('small')).toHaveClass('p-4');
    expect(screen.getByTestId('large')).toHaveClass('p-5');
    expect(screen.getByTestId('none').className).not.toMatch(/\bp-\d/);
  });

  it('rise under the pointer and show the keyboard when they open something', () => {
    render(
      <Card interactive asChild>
        <a href="/classes/cp-a">CP-A</a>
      </Card>,
    );

    const card = screen.getByRole('link', { name: 'CP-A' });
    expect(card).toHaveClass('border-hairline', 'hover:shadow-raised', 'focus-visible:ring-2');
  });
});
