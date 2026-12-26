import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AttendanceStatusBadge } from '../attendance-status-badge';

describe('AttendanceStatusBadge', () => {
  it('renders the French label', () => {
    render(<AttendanceStatusBadge status="ABSENT" />);
    expect(screen.getByText('Absent')).toBeTruthy();
  });

  it.each([
    ['PRESENT', 'Présent', 'positive'],
    ['LATE', 'Retard', 'caution'],
    ['ABSENT', 'Absent', 'negative'],
    ['EXCUSED', 'Excusé', 'neutral'],
  ] as const)('says %s with its word, its shape and its meaning', (status, word, meaning) => {
    render(<AttendanceStatusBadge status={status} />);

    const chip = screen.getByText(word);
    expect(chip).toHaveAttribute('data-status', meaning);
    expect(chip.querySelector('svg')).toBeInTheDocument();
  });
});
