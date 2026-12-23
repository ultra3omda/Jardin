import { describe, expect, it } from 'vitest';

import { compareByName, matchesName } from './student-name-search';

describe('matchesName', () => {
  it.each([
    ['ignores accents', 'Élyès Émani', 'elyes'],
    ['ignores accents in what is typed', 'Elyes Emani', 'Élyès'],
    ['ignores case', 'Élyès Émani', 'EMANI'],
    ['accepts the last name first', 'Ali Zouari', 'zouari ali'],
    ['accepts fragments', 'Ali Zouari', 'zou al'],
    ['ignores extra spaces', 'Ali Zouari', '  zouari   ali '],
    ['ignores the hamza and the vowel marks of Arabic', 'أَحمد التونسي', 'احمد'],
    ['matches everybody when nothing is typed', 'Ali Zouari', '   '],
  ])('%s', (_rule, name, typed) => {
    expect(matchesName(name, typed)).toBe(true);
  });

  it('needs every word to match', () => {
    expect(matchesName('Ali Zouari', 'zouari sami')).toBe(false);
  });
});

describe('compareByName', () => {
  it('orders by last then first name, whatever the accents and the case', () => {
    const pupils = [
      { firstName: 'Zied', lastName: 'ben ali' },
      { firstName: 'Sami', lastName: 'Zouari' },
      { firstName: 'Élyès', lastName: 'Émani' },
      { firstName: 'Amine', lastName: 'Ben Ali' },
    ];
    expect([...pupils].sort(compareByName).map((p) => p.firstName)).toEqual([
      'Amine',
      'Zied',
      'Élyès',
      'Sami',
    ]);
  });
});
