import { describe, expect, it } from 'vitest';

import { inDinars, readDay, readMillimes, textOf } from './cells';

const NBSP = '\u00a0';
const NARROW_NBSP = '\u202f';

describe('textOf', () => {
  it('reads a cell whatever its type, without stray spaces', () => {
    expect(textOf(`  Scolarité${NBSP} annuelle `)).toBe('Scolarité annuelle');
    expect(textOf(1234567)).toBe('1234567');
    expect(textOf(null)).toBe('');
    expect(textOf(undefined)).toBe('');
  });

  it('drops the characters a database refuses', () => {
    expect(textOf('Scolarité\u0000\u0007 annuelle')).toBe('Scolarité annuelle');
  });
});

describe('inDinars', () => {
  it('writes an amount without losing a millime', () => {
    expect(inDinars(150_000)).toBe('150.000');
    expect(inDinars(1_250_500)).toBe('1250.500');
    expect(inDinars(5)).toBe('0.005');
  });
});

describe('readMillimes', () => {
  it.each([
    ['520.0', 520_000],
    ['520', 520_000],
    [520, 520_000],
    [33.333333, 33_333],
    ['33.3333', 33_333],
    ['1 250,500', 1_250_500],
    [`1${NBSP}250,500`, 1_250_500],
    [`1${NARROW_NBSP}250.5`, 1_250_500],
    ['1250,500', 1_250_500],
    ['1 234 567', 1_234_567_000],
    ['0,500', 500],
    ['520,000', 520_000],
    ['35.000', 35_000],
  ])('reads %s', (cell, millimes) => {
    expect(readMillimes(cell)).toBe(millimes);
  });

  it.each(['1,250', '1.250', '10,500', '20.000'])(
    'does not choose between dinars and thousands of dinars for %s',
    (cell) => {
      expect(readMillimes(cell)).toBeNull();
    },
  );

  it.each([
    '',
    'abc',
    '-',
    '12 50',
    '520 DT',
    '1,250,500.5.1',
    '12 345 678',
    '0',
    0,
    -20,
    '-20',
    Number.NaN,
    null,
    undefined,
    true,
  ])('refuses %s instead of recording a wrong amount', (cell) => {
    expect(readMillimes(cell)).toBeNull();
  });
});

describe('readDay', () => {
  it.each([
    ['2026-02-11Z', '2026-02-11'],
    ['2026-02-11', '2026-02-11'],
    ['2026-02-11+01:00', '2026-02-11'],
    ['2026-02-11T00:00:00Z', '2026-02-11'],
    ['2026-02-11 00:00:00.0', '2026-02-11'],
    ['11/02/2026', '2026-02-11'],
    ['1/2/2026', '2026-02-01'],
    ['01-02-2026', '2026-02-01'],
  ])('reads %s', (cell, day) => {
    expect(readDay(cell)).toBe(day);
  });

  it.each([
    '',
    'Z',
    '2026-02-30',
    '2026-13-01',
    '31/02/2026',
    '0026-02-11',
    '2126-02-11',
    '11/02/26',
    'hier',
    46064,
    null,
    undefined,
  ])('refuses %s instead of inventing a day', (cell) => {
    expect(readDay(cell)).toBeNull();
  });
});
