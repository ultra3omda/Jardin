import { describe, expect, it } from 'vitest';

import { sameText } from './same-text';

describe('sameText', () => {
  it('leaves the capitals to the database', () => {
    expect(sameText('Salle 12')).toEqual({ equals: 'Salle 12', mode: 'insensitive' });
  });

  it.each([
    ['ben_ali@ecole.test', 'ben\\_ali@ecole.test'],
    ['100%', '100\\%'],
    ['a\\b', 'a\\\\b'],
  ])('keeps the signs of a pattern for what they are: %s', (text, equals) => {
    expect(sameText(text).equals).toBe(equals);
  });
});
