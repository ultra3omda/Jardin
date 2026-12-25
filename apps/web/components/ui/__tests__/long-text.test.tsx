import { describe, expect, it } from 'vitest';

import { excerptOf } from '../long-text';

const words = (count: number): string => Array.from({ length: count }, () => 'texte').join(' ');

describe('excerptOf', () => {
  it('leaves a text whole when a button would only bring its last words', () => {
    const text = `${words(20)}\n\nÀ demain`;

    expect(excerptOf(text)).toBe(text);
  });

  it('cuts a long text after a whole word', () => {
    const excerpt = excerptOf(words(100));

    expect(excerpt).toMatch(/^(texte )+texte…$/);
    expect(excerpt.length).toBeLessThanOrEqual(201);
  });

  it('cuts many short lines at the end of one', () => {
    expect(excerptOf('un\ndeux\ntrois\n\ncinq\nsix\nsept')).toBe('un\ndeux\ntrois…');
  });

  it('still cuts an address or a word that never ends', () => {
    expect(excerptOf('a'.repeat(1000))).toHaveLength(201);
  });
});
