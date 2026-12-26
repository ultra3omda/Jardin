import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { semantic } from '@klasso/ui-mobile';

import { PROBLEM_TEXT, SUCCESS_TEXT } from '../grade-tone';
import { READABLE, contrast } from './contrast';

const SOURCE = readFileSync(join(__dirname, '..', 'grade-tone.ts'), 'utf8');

describe('the colours of « done » and « refused »', () => {
  it.each([
    ['done', SUCCESS_TEXT],
    ['refused', PROBLEM_TEXT],
  ])('%s can be read on a card and on the page', (_, color) => {
    expect(contrast(color, semantic.card)).toBeGreaterThanOrEqual(READABLE);
    expect(contrast(color, semantic.page)).toBeGreaterThanOrEqual(READABLE);
  });

  // A family took the colour of 13 out of 20 for a failure: a mark is written in ink.
  it('are no longer those of a mark', () => {
    expect(SOURCE).not.toMatch(/gradeTone|GRADE_TONES/);
  });
});
