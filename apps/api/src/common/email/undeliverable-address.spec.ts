import { describe, expect, it } from 'vitest';

import { isUndeliverableEmail } from './undeliverable-address';

describe('isUndeliverableEmail', () => {
  it.each([
    'parent-7f3a@import.invalid',
    'anyone@invalid',
    'Parent-7F3A@IMPORT.INVALID',
    'parent-0000@import.klasso.tn',
    'admin@some-school.import.klasso.tn',
    ' parent-0000@import.klasso.tn ',
  ])('knows that nobody reads %s', (address) => {
    expect(isUndeliverableEmail(address)).toBe(true);
  });

  it.each([
    'leila@example.tn',
    'support@klasso.tn',
    'leila@invalid.tn',
    'leila@notimport.klasso.tn',
    'import.klasso.tn@example.tn',
    'leila.invalid@example.tn',
  ])('leaves %s alone', (address) => {
    expect(isUndeliverableEmail(address)).toBe(false);
  });
});
