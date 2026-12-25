import { describe, expect, it } from 'vitest';

import { ofName, whose } from './of-name';

describe('whose something is, in French', () => {
  it.each([
    ['Salma Gharbi', 'de Salma Gharbi'],
    ['Amine Gharbi', "d'Amine Gharbi"],
    ['Élyes Gharbi', "d'Élyes Gharbi"],
    ['École Les Jasmins', "d'École Les Jasmins"],
    ['Œuvre des enfants', "d'Œuvre des enfants"],
    ['Youssef Gharbi', 'de Youssef Gharbi'],
    ['Hamza Gharbi', 'de Hamza Gharbi'],
    ['سلمى', 'de سلمى'],
  ])('%s: %s', (name, expected) => {
    expect(ofName(name)).toBe(expected);
  });

  it('gives a text the name in both ways, for French and for the other languages', () => {
    expect(whose('Amine')).toEqual({ name: 'Amine', ofName: "d'Amine" });
  });
});
