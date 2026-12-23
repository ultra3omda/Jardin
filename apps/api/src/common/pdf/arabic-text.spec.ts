import { describe, expect, it } from 'vitest';

import { hasArabic, joinLamAlef, startsInArabic } from './arabic-text';

const JOINER = '\u200D';

describe('joinLamAlef', () => {
  it.each([
    ['alone at the start of a word', 'لا', '\uFEFB'],
    ['after a letter that does not attach', 'ولا', 'و\uFEFB'],
    ['attached to the letter before', 'بلال', `ب${JOINER}\uFEFCل`],
    ['attached to a letter only Tunisian names use', 'ڨلال', `ڨ${JOINER}\uFEFCل`],
    ['after the article', 'الأمين', 'ا\uFEF7مين'],
    ['with a madda', 'الآن', 'ا\uFEF5ن'],
    ['with a hamza below', 'الإمام', 'ا\uFEF9مام'],
    ['with a vowel sign between the two', 'سلّام', `س${JOINER}\uFEFC\u0651م`],
    ['with a vowel sign before them', 'سَلام', `س\u064E${JOINER}\uFEFCم`],
    ['after a space', 'بن لادن', 'بن \uFEFBدن'],
  ])('writes the pair as one character %s', (_, text, joined) => {
    expect(joinLamAlef(text)).toBe(joined);
  });

  it('writes every pair of the text', () => {
    expect(joinLamAlef('الأمين / الأمين')).toBe('ا\uFEF7مين / ا\uFEF7مين');
  });

  it.each(['Élève : Lina', 'محمد علي', '15,5/20', ''])('leaves %j as it is', (text) => {
    expect(joinLamAlef(text)).toBe(text);
  });
});

it.each([
  ['Lina Trabelsi', false, false],
  ['Élève : لينا', true, false],
  ['لينا (CM1)', true, true],
  ['1. لينا', true, true],
  ['12 / 20', false, false],
])('%j: has Arabic %s, starts in Arabic %s', (text, has, starts) => {
  expect(hasArabic(text)).toBe(has);
  expect(startsInArabic(text)).toBe(starts);
});
