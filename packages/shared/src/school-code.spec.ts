import { describe, expect, it } from 'vitest';

import { codeFromName, isSchoolCode, SCHOOL_CODE_LENGTH } from './school-code';

describe('codeFromName', () => {
  it.each([
    ['École Les Jasmins', 'ecole-les-jasmins'],
    ['École du Sacré-Cœur', 'ecole-du-sacre-coeur'],
    ["  Jardin d'enfants « Ennour » ", 'jardin-d-enfants-ennour'],
    ['École 2 Mars 1934', 'ecole-2-mars-1934'],
    ['مدرسة النور', ''],
    ['', ''],
  ])('%s → %s', (name, code) => {
    expect(codeFromName(name)).toBe(code);
  });

  it('gives a code that is accepted, even for a very long name', () => {
    const code = codeFromName(`École ${'des Oliviers et '.repeat(10)}`);

    expect(code.length).toBeLessThanOrEqual(SCHOOL_CODE_LENGTH.max);
    expect(isSchoolCode(code)).toBe(true);
  });
});

describe('isSchoolCode', () => {
  it.each(['Jasmins', 'les jasmins', 'école', '-jasmins', 'jasmins-', 'les_jasmins', 'ab', ''])(
    'refuses « %s »',
    (text) => {
      expect(isSchoolCode(text)).toBe(false);
    },
  );

  it('refuses one that is too long for an address', () => {
    expect(isSchoolCode('a'.repeat(SCHOOL_CODE_LENGTH.max))).toBe(true);
    expect(isSchoolCode('a'.repeat(SCHOOL_CODE_LENGTH.max + 1))).toBe(false);
  });
});
