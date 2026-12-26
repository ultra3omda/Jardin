import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Steps } from '../steps';

const STEPS = ['Années', 'Correspondance', 'Vérification'];

describe('The steps of a task', () => {
  it('say in full which one is on the screen, and out of how many', () => {
    render(<Steps label="Étapes du passage" steps={STEPS} current={1} />);

    expect(screen.getByText('Étape 2 sur 3')).toBeInTheDocument();
    const steps = within(screen.getByRole('list', { name: 'Étapes du passage' }));
    expect(steps.getAllByRole('listitem').map((step) => step.textContent)).toEqual(STEPS);
  });

  it('mark the one on the screen, and fill the bar up to it', () => {
    render(<Steps label="Étapes du passage" steps={STEPS} current={1} />);

    const [done, current, toCome] = screen.getAllByRole('listitem');
    expect(current).toHaveAttribute('aria-current', 'step');
    expect(done).not.toHaveAttribute('aria-current');
    expect(done?.firstElementChild).toHaveClass('bg-primary');
    expect(current?.firstElementChild).toHaveClass('bg-primary');
    expect(toCome?.firstElementChild).toHaveClass('bg-hairline');
  });
});
