import { describe, expect, it } from 'vitest';

import { areSameFamily, nameKey, splitRosterName } from './names';

describe('nameKey', () => {
  it('ignores the order, the case, the accents and the punctuation', () => {
    const key = nameKey('Ben Testfam Éloïse');

    expect(nameKey('éloise   BEN TESTFAM')).toBe(key);
    expect(nameKey('Eloïse Ben-Testfam')).toBe(key);
  });

  it('reads Arabic names whatever their vowel marks', () => {
    expect(nameKey('أَحمد بن تجريبي')).toBe(nameKey('تجريبي احمد بن'));
  });

  it('tells two pupils apart', () => {
    expect(nameKey('Testfam Sami')).not.toBe(nameKey('Testfam Samia'));
  });
});

describe('splitRosterName', () => {
  it('reads the family name first, as the list of pupils writes it', () => {
    expect(splitRosterName('Testfam Sami')).toEqual({
      lastName: 'Testfam',
      firstName: 'Sami',
      isGuess: false,
    });
  });

  it('finds where the first name starts in a payment, which turns the name round', () => {
    expect(splitRosterName('Ben Testfam Mohamed Amine', ['Mohamed Amine Ben Testfam'])).toEqual({
      lastName: 'Ben Testfam',
      firstName: 'Mohamed Amine',
      isGuess: false,
    });
    expect(splitRosterName('Testfam Exemple Lina', ['LINA  testfam exemple'])).toEqual({
      lastName: 'Testfam Exemple',
      firstName: 'Lina',
      isGuess: false,
    });
  });

  it('does not take a payment written in the same order for a proof', () => {
    expect(splitRosterName('Testfam Exemple Lina', ['Testfam Exemple Lina']).isGuess).toBe(true);
  });

  it('keeps a compound first name whole, and says that it is a guess', () => {
    expect(splitRosterName('Testfam Exemple Mohamed Amine')).toEqual({
      lastName: 'Testfam Exemple',
      firstName: 'Mohamed Amine',
      isGuess: true,
    });
    expect(splitRosterName('Testfam Exemple Lina')).toEqual({
      lastName: 'Testfam Exemple',
      firstName: 'Lina',
      isGuess: true,
    });
  });

  it('never leaves a particle alone as a family name', () => {
    expect(splitRosterName('Ben Testfam Sami')).toEqual({
      lastName: 'Ben Testfam',
      firstName: 'Sami',
      isGuess: false,
    });
    expect(splitRosterName('Ben El Testfam Sami')).toMatchObject({
      lastName: 'Ben El Testfam',
      isGuess: false,
    });
  });

  it('asks for a check when there is a single word', () => {
    expect(splitRosterName('  Sami ')).toEqual({ firstName: 'Sami', lastName: '', isGuess: true });
  });
});

describe('areSameFamily', () => {
  it.each([
    ['Testfam', 'TESTFAM'],
    ['Ben Testfam', 'ben  testfam'],
    ['Ben Testfam', 'Testfam'],
    ['Bentestfam', 'Ben Testfam'],
    ['Testfam Exemple', 'Testfam'],
  ])('takes %s and %s for one family', (one, other) => {
    expect(areSameFamily(one, other)).toBe(true);
    expect(areSameFamily(other, one)).toBe(true);
  });

  it.each([
    ['Testfam', 'Autrefam'],
    ['Ben Testfam', 'Ben Autrefam'],
    ['Testfam', 'Testfamille'],
    ['Ben', 'Ben Testfam'],
    ['', 'Testfam'],
    ['', ''],
  ])('keeps "%s" and "%s" apart', (one, other) => {
    expect(areSameFamily(one, other)).toBe(false);
    expect(areSameFamily(other, one)).toBe(false);
  });
});
