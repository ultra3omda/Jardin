import { render, screen } from '@testing-library/react';
import { STATUS_ROLES, type StatusRole } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { StatusChip } from '../status-chip';

/** The shape lucide draws for each meaning. */
const SHAPE: Record<StatusRole, string> = {
  positive: 'lucide-check',
  caution: 'lucide-clock',
  negative: 'lucide-triangle-alert',
  info: 'lucide-info',
  rest: 'lucide-moon',
  neutral: 'lucide-minus',
};

const chip = (word: string) => screen.getByText(word).closest('[data-status]') as HTMLElement;

describe('StatusChip', () => {
  it.each(STATUS_ROLES)('says « %s » with a shape, a word and a colour', (role) => {
    render(<StatusChip role={role}>Le mot</StatusChip>);

    const shape = chip('Le mot').querySelector('svg');
    expect(chip('Le mot')).toHaveAttribute('data-status', role);
    expect(shape).toHaveClass(SHAPE[role]);
    expect(chip('Le mot')).toHaveClass(`bg-${role}-soft`, `text-${role}`);
  });

  it('is read as its word alone: the shape is for the eyes', () => {
    render(<StatusChip role="positive">Présent</StatusChip>);

    expect(chip('Présent')).toHaveTextContent(/^Présent$/);
    expect(chip('Présent').querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it.each([
    ['attendance', 'PRESENT', 'positive'],
    ['attendance', 'LATE', 'caution'],
    ['attendance', 'ABSENT', 'negative'],
    ['invoice', 'PENDING', 'info'],
    ['mood', 'TIRED', 'rest'],
    ['invoice', 'CANCELLED', 'neutral'],
  ] as const)('finds the meaning of %s %s: %s', (domain, value, role) => {
    render(
      <StatusChip domain={domain} value={value}>
        Le mot
      </StatusChip>,
    );

    expect(chip('Le mot')).toHaveAttribute('data-status', role);
  });

  it('shows a status the table does not know without a colour, not with a wrong one', () => {
    render(
      <StatusChip domain="invoice" value="DISPUTED">
        Contestée
      </StatusChip>,
    );

    expect(chip('Contestée')).toHaveAttribute('data-status', 'neutral');
  });

  it('fills the gravest states by itself, and any other on demand', () => {
    render(
      <>
        <StatusChip domain="security" value="HIGH">
          Grave
        </StatusChip>
        <StatusChip domain="security" value="LOW">
          Léger
        </StatusChip>
        <StatusChip role="caution" filled>
          Plein
        </StatusChip>
        <StatusChip domain="security" value="HIGH" filled={false}>
          Pâle
        </StatusChip>
      </>,
    );

    expect(chip('Grave')).toHaveClass('bg-negative-solid', 'text-negative-on-solid');
    expect(chip('Léger')).toHaveClass('bg-info-soft');
    expect(chip('Plein')).toHaveClass('bg-caution-solid', 'text-caution-on-solid');
    expect(chip('Pâle')).toHaveClass('bg-negative-soft');
  });

  it('is small by default, and larger where it stands alone', () => {
    render(
      <>
        <StatusChip role="info">Petit</StatusChip>
        <StatusChip role="info" size="md">
          Grand
        </StatusChip>
      </>,
    );

    expect(chip('Petit')).toHaveClass('text-xs', 'rounded-full');
    expect(chip('Grand')).toHaveClass('text-sm');
  });

  it('is announced when it is asked to be: a status that changes under the finger', () => {
    render(
      <>
        <StatusChip role="caution" announce>
          Retard
        </StatusChip>
        <StatusChip role="positive">Présent</StatusChip>
      </>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Retard');
  });
});
