import { describe, expect, it } from 'vitest';

import { crashWords, MAX_CRASH_WORDS } from './crash-words';

describe('what the crash of a screen says of itself', () => {
  it.each([
    ["Cannot read property 'firstName' of null", "Cannot read property 'firstName' of null"],
    ["Can't find variable: Intl", "Can't find variable: Intl"],
    [
      "undefined is not an object (evaluating 'pupil.lastName.charAt')",
      "undefined is not an object (evaluating 'pupil.lastName.charAt')",
    ],
    ['Invalid time value', 'Invalid time value'],
    ["it's the pupil's 'firstName'", "it's the pupil's 'firstName'"],
  ])('keeps the names of the code: %s', (message, words) => {
    expect(crashWords(message)).toBe(words);
  });

  it.each([
    ['"Amine Trabelsi" is not valid JSON', '"…" is not valid JSON'],
    ["Cannot convert 'Amine' to a number", "Cannot convert '…' to a number"],
    [
      'Unexpected text node: Amine Trabelsi. A text node cannot be a child of a <View>.',
      'Unexpected text node: …. A text node cannot be a child of a <View>.',
    ],
    [
      'Text string `أمين` must be rendered within a <Text>',
      'Text string `…` must be rendered within a <Text>',
    ],
    ["Can't read 'Amine''Sarra' of it's list", "Can't read '…''…' of it's list"],
    ["'Amine Trabelsi' and a 'mark", "'…' and a 'mark"],
  ])('leaves out the text of the page it quotes: %s', (message, words) => {
    expect(crashWords(message)).toBe(words);
  });

  it('is short', () => {
    expect(crashWords('x'.repeat(5000))).toHaveLength(MAX_CRASH_WORDS);
  });
});
