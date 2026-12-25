import { describe, it, expect } from 'vitest';

import { deriveAssignmentStatus, splitAmount } from './fee-installment.util';

describe('splitAmount', () => {
  it('splits an amount that divides', () => {
    expect(splitAmount(900, 3)).toEqual([300, 300, 300]);
  });

  it('puts what does not divide on the first part', () => {
    expect(splitAmount(100, 3)).toEqual([33.334, 33.333, 33.333]);
    expect(splitAmount(0.002, 3)).toEqual([0.002, 0, 0]);
  });

  it('refuses to split in nothing', () => {
    expect(() => splitAmount(100, 0)).toThrow();
  });
});

describe('deriveAssignmentStatus', () => {
  it('PAID quand tout est payé', () => {
    expect(deriveAssignmentStatus(900, 900)).toBe('PAID');
  });
  it('PARTIAL quand partiellement payé', () => {
    expect(deriveAssignmentStatus(900, 300)).toBe('PARTIAL');
  });
  it('DUE quand rien payé', () => {
    expect(deriveAssignmentStatus(900, 0)).toBe('DUE');
  });
  it('is settled when nothing is due', () => {
    expect(deriveAssignmentStatus(0, 0)).toBe('PAID');
  });
});
