import { describe, expect, it } from 'vitest';

import { generateTemporaryPassword } from './temporary-password';

/** Same bounds as every DTO that accepts a password chosen by a person. */
const POLICY_MIN_LENGTH = 12;
const POLICY_MAX_LENGTH = 128;
const SAMPLE_SIZE = 500;

describe('generateTemporaryPassword', () => {
  const samples = Array.from({ length: SAMPLE_SIZE }, () => generateTemporaryPassword());

  it('satisfies the password policy', () => {
    for (const password of samples) {
      expect(password.length).toBeGreaterThanOrEqual(POLICY_MIN_LENGTH);
      expect(password.length).toBeLessThanOrEqual(POLICY_MAX_LENGTH);
    }
  });

  it('can be read aloud or copied from paper: no capital, no look-alike', () => {
    for (const password of samples) {
      expect(password).toMatch(/^[a-km-np-z2-9]{4}(-[a-km-np-z2-9]{4}){2}$/);
    }
  });

  it('draws from the whole alphabet and never repeats itself', () => {
    expect(new Set(samples).size).toBe(SAMPLE_SIZE);
    const used = new Set(samples.join('').replaceAll('-', ''));
    expect(used.size).toBe(32);
  });
});
