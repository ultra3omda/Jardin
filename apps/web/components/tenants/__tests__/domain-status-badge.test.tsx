import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DomainStatusBadge } from '../domain-status-badge';

/** The chip around a word: `StatusChip` says what it means in `data-status`. */
const chipOf = (word: string) => screen.getByText(word).closest('[data-status]');

describe('DomainStatusBadge', () => {
  it('renders the French label for PROVISIONING', () => {
    render(<DomainStatusBadge status="PROVISIONING" />);
    expect(screen.getByText('Domaine en cours…')).toBeTruthy();
  });

  it('renders the French label for ACTIVE', () => {
    render(<DomainStatusBadge status="ACTIVE" />);
    expect(screen.getByText('Domaine actif')).toBeTruthy();
  });

  it('renders the French label for FAILED', () => {
    render(<DomainStatusBadge status="FAILED" />);
    expect(screen.getByText('Échec domaine')).toBeTruthy();
  });

  it('says in words that a school has no address of its own', () => {
    render(<DomainStatusBadge status="NONE" />);
    expect(screen.getByText('Aucun domaine')).toBeTruthy();
  });

  it.each([
    ['PROVISIONING', 'Domaine en cours…', 'info'],
    ['ACTIVE', 'Domaine actif', 'positive'],
    ['FAILED', 'Échec domaine', 'negative'],
    ['NONE', 'Aucun domaine', 'neutral'],
  ] as const)('%s is shown as %s means: %s, with its shape', (status, word, meaning) => {
    render(<DomainStatusBadge status={status} />);
    const chip = chipOf(word);
    expect(chip).toHaveAttribute('data-status', meaning);
    // A colour never speaks alone: the shape of the meaning stands before the word.
    expect(chip?.querySelector('svg')).not.toBeNull();
  });
});
