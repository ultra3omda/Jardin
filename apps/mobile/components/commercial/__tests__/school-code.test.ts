import { codeFromName, isSchoolCode, SCHOOL_CODE_LENGTH } from '../school-code';

/** The website suggests the same ones: `apps/web/lib/school/__tests__/school-code.test.ts`. */
describe('The code that a name suggests', () => {
  it.each([
    ['École Les Jasmins', 'ecole-les-jasmins'],
    ['École du Sacré-Cœur', 'ecole-du-sacre-coeur'],
    ["  Jardin d'enfants « Ennour » ", 'jardin-d-enfants-ennour'],
    ['École 2 Mars 1934', 'ecole-2-mars-1934'],
    ['مدرسة النور', ''],
    ['', ''],
  ])('for "%s" is "%s"', (name, code) => {
    expect(codeFromName(name)).toBe(code);
  });

  it('is accepted, even for a very long name', () => {
    const code = codeFromName(`École ${'des Oliviers et '.repeat(10)}`);

    expect(code.length).toBeLessThanOrEqual(SCHOOL_CODE_LENGTH.max);
    expect(isSchoolCode(code)).toBe(true);
  });
});

describe('A code that the API would refuse', () => {
  it.each(['Jasmins', 'les jasmins', 'école', '-jasmins', 'jasmins-', 'les_jasmins', 'ab', ''])(
    'is seen on the phone: "%s"',
    (text) => {
      expect(isSchoolCode(text)).toBe(false);
    },
  );

  it('is also the one that is too long', () => {
    expect(isSchoolCode('a'.repeat(SCHOOL_CODE_LENGTH.max))).toBe(true);
    expect(isSchoolCode('a'.repeat(SCHOOL_CODE_LENGTH.max + 1))).toBe(false);
  });
});
