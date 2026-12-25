import { describe, expect, it } from 'vitest';

import { compareByName } from './student-name-search';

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
