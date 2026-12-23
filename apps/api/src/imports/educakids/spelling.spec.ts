import { describe, expect, it } from 'vitest';

import { isMisspelling } from './spelling';

describe('isMisspelling', () => {
  it.each([
    ['a letter for another', 'Adam Doublefam', 'Doublefam Adem'],
    ['a letter more', 'Yasmine Doublefam', 'Doublefam Yessmine'],
    ['a family name', 'Lina Testfam', 'Testfame Lina'],
    ['two first names', 'Mohamed Adam Doublefam', 'Doublefam Mohammed Adem'],
    ['a particle more', 'Lina Ben Autrefam', 'Autrefam Lina'],
    ['a second first name left out', 'Mohamed Adam Doublefam', 'Doublefam Adam'],
    ['accents and case', 'LÉA doublefam', 'Doublefam Lea'],
  ])('accepts %s', (_, one, other) => {
    expect(isMisspelling(one, other)).toBe(true);
    expect(isMisspelling(other, one)).toBe(true);
  });

  it.each([
    ['a brother or a sister', 'Adam Doublefam', 'Doublefam Lina'],
    ['the same first name in another family', 'Adam Doublefam', 'Testfam Adam'],
    ['a particle as the only word in common', 'Adam Ben Doublefam', 'Ben Testfam Adem'],
    ['a first name alone', 'Adam', 'Doublefam Adam'],
    ['short names one letter apart in two', 'Ons Doublefam', 'Doublefam Ines'],
    ['no name at all', '', ''],
  ])('refuses %s', (_, one, other) => {
    expect(isMisspelling(one, other)).toBe(false);
    expect(isMisspelling(other, one)).toBe(false);
  });
});
