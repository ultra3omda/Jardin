import { describe, expect, it } from 'vitest';

import { readScore, scoreText } from '../score-input';

describe('reading a mark that was typed', () => {
  it.each([
    ['15', 15],
    ['15.5', 15.5],
    ['12,25', 12.25],
    [' 0 ', 0],
    ['20', 20],
    ['14,', 14],
    ['١٥', 15],
    ['١٢٫٥', 12.5],
  ])('takes %s', (typed, score) => {
    expect(readScore(typed, 20)).toEqual({ kind: 'score', score });
  });

  it('does not take an empty cell for a zero', () => {
    expect(readScore('', 20)).toEqual({ kind: 'empty' });
    expect(readScore('   ', 20)).toEqual({ kind: 'empty' });
  });

  it.each([
    ['25', 'out-of-scale'],
    ['-1', 'out-of-scale'],
    ['abs', 'not-a-number'],
    ['1e1', 'not-a-number'],
    ['12,5,5', 'not-a-number'],
    ['12,345', 'too-precise'],
    ['٢٥', 'out-of-scale'],
  ])('refuses %s: %s', (typed, problem) => {
    expect(readScore(typed, 20)).toEqual({ kind: 'refused', problem });
  });

  it('writes it back the French way', () => {
    expect(scoreText(12.25)).toBe('12,25');
    expect(scoreText(8)).toBe('8');
  });
});
