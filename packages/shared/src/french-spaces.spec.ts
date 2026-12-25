import { describe, expect, it } from 'vitest';

import { holdFrenchSpaces } from './french-spaces';

describe('the spaces of French punctuation', () => {
  it('keep each sign on the line of its word', () => {
    expect(
      holdFrenchSpaces({
        ask: 'Supprimer le groupe « {name} » ?',
        parts: [
          'Attention : lu ; noté !',
          { count: '{n, plural, one {# élève :} other {# élèves :}}' },
        ],
      }),
    ).toEqual({
      ask: 'Supprimer le groupe «\u00a0{name}\u00a0»\u00a0?',
      parts: [
        'Attention\u00a0: lu\u00a0; noté\u00a0!',
        { count: '{n, plural, one {# élève\u00a0:} other {# élèves\u00a0:}}' },
      ],
    });
  });

  it('leave everything else as it is written', () => {
    const texts = [
      'De 8:30 à 9:15',
      'https://klasso.tn?a=1',
      '{n, number, ::percent}',
      'Oui, non.',
    ];

    expect(holdFrenchSpaces(texts)).toEqual(texts);
    expect(holdFrenchSpaces([12, null, true])).toEqual([12, null, true]);
  });
});
