import { describe, expect, it } from 'vitest';

import { internationalPhone, tunisianPhone } from './phone';

const NUMBER = '20123456';

describe('tunisianPhone', () => {
  it.each([
    '20123456',
    '20 123 456',
    '20-123-456',
    '+216 20 123 456',
    '0021620123456',
    '216 20123456',
    '20123456.0',
  ])('reads %s as one and the same number', (raw) => {
    expect(tunisianPhone(raw)).toBe(NUMBER);
  });

  it.each([
    '20123456 / 98765401',
    '20 123 456, 98 765 401',
    '20123456 ; 98765401',
    '20123456 98765401',
    '+216 20123456 +216 98765401',
    '00000000 / 20123456',
    '20123456 ou 98765401',
  ])('keeps the first number that can ring in « %s »', (raw) => {
    expect(tunisianPhone(raw)).toBe(NUMBER);
  });

  it('does not mistake the start of a number for the code of the country', () => {
    expect(tunisianPhone('21620123')).toBe('21620123');
    expect(tunisianPhone('21620123 98765401')).toBe('21620123');
  });

  it.each([
    '',
    '-',
    '0',
    '00000000',
    '22222222',
    '20000000',
    '99999990',
    '12345678',
    '23456789',
    '98765432',
    '2012345',
    '201234567',
    '+33 6 12 34 56 78',
    'aucun',
  ])('takes « %s » for no number at all', (raw) => {
    expect(tunisianPhone(raw)).toBeNull();
  });

  it('reads back what it writes, a number that starts like the country included', () => {
    expect(internationalPhone('20123456')).toBe('+216 20 123 456');
    expect(tunisianPhone(internationalPhone('21620123'))).toBe('21620123');
  });

  it('takes a missing cell for no number at all', () => {
    expect(tunisianPhone(null)).toBeNull();
    expect(tunisianPhone(undefined)).toBeNull();
  });
});
