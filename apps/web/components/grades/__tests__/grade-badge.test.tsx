import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GradeBadge } from '../grade-badge';

describe('GradeBadge', () => {
  it('writes a mark over its scale, as a French reader does', () => {
    render(<GradeBadge value={15} outOf={20} />);
    expect(screen.getByText('15,00/20')).toBeTruthy();
  });

  it('renders an em dash for a null grade', () => {
    render(<GradeBadge value={null} />);
    expect(screen.getByText('—')).toBeTruthy();
  });

  // The coral of the brand looks red: a passing mark in coral reads as a failure.
  it.each([
    [18, 'text-green-800'],
    [13, 'text-amber-800'],
    [7, 'text-red-800'],
  ])('writes %d out of 20 in the colour of what it is worth', (value, colour) => {
    render(<GradeBadge value={value} />);
    expect(screen.getByText(`${value},00/20`)).toHaveClass(colour);
  });
});
