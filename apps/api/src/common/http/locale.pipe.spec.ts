import { describe, expect, it } from 'vitest';

import { LocalePipe } from './locale.pipe';

describe('LocalePipe', () => {
  const pipe = new LocalePipe();

  it.each(['fr', 'en', 'ar', 'es'])('gives %s to whoever asks for it', (locale) => {
    expect(pipe.transform(locale)).toBe(locale);
  });

  it.each([undefined, '', 'de', ['ar', 'en'], { ar: 'x' }, 'constructor'])(
    'speaks French to whoever asks for %j',
    (asked) => {
      expect(pipe.transform(asked)).toBe('fr');
    },
  );
});
