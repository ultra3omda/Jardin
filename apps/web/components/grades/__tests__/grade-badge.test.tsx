import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GradeBadge } from '../grade-badge';
import { GradeInInk } from '../grade-in-ink';

describe('GradeBadge', () => {
  it('writes a mark over its scale, as a French reader does', () => {
    render(<GradeBadge value={15} outOf={20} />);
    expect(screen.getByText('15,00/20')).toBeTruthy();
  });

  it('renders an em dash for a null grade', () => {
    render(<GradeBadge value={null} />);
    expect(screen.getByText('—')).toBeTruthy();
  });

  // A mark is a quantity, not a verdict: a low one in red reads as a failure before it is read.
  it.each([18, 13, 7])('writes %d out of 20 in ink, whatever it is worth', (value) => {
    render(<GradeBadge value={value} />);
    const mark = screen.getByText(`${value},00/20`);
    expect(mark).toHaveClass('text-foreground', 'tabular-nums');
    expect(mark.className).not.toMatch(/positive|caution|negative|green|amber|red/);
  });
});

describe('GradeInInk', () => {
  it('writes a mark over another scale', () => {
    render(<GradeInInk value={7.5} outOf={10} />);
    expect(screen.getByText('7,50/10')).toHaveClass('text-foreground');
  });

  it('writes the dash of a missing mark paler than a mark', () => {
    render(<GradeInInk value={null} />);
    expect(screen.getByText('—')).toHaveClass('text-muted-foreground');
  });
});
