import { describe, expect, it } from 'vitest';

import { matchesSearch } from './text-search';

describe('matchesSearch', () => {
  it.each([
    ['ignores accents', 'Élyès Émani', 'elyes'],
    ['ignores accents in what is typed', 'Elyes Emani', 'Élyès'],
    ['ignores case', 'Élyès Émani', 'EMANI'],
    ['accepts the last name first', 'Ali Zouari', 'zouari ali'],
    ['accepts fragments', 'Ali Zouari', 'zou al'],
    ['ignores extra spaces', 'Ali Zouari', '  zouari   ali '],
    ['ignores the hamza and the vowel marks of Arabic', 'أَحمد التونسي', 'احمد'],
    ['matches everything when nothing is typed', 'Ali Zouari', '   '],
  ])('%s', (_rule, text, typed) => {
    expect(matchesSearch(text, typed)).toBe(true);
  });

  it('needs every word to match', () => {
    expect(matchesSearch('Ali Zouari', 'zouari sami')).toBe(false);
  });
});
