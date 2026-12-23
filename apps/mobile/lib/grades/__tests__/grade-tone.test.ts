import { GRADE_TONES, gradeTone, type GradeTone } from '../grade-tone';
import { READABLE, contrast } from './contrast';

const TONES = Object.keys(GRADE_TONES) as GradeTone[];

describe('the colour of an average', () => {
  it.each<[number, number, GradeTone]>([
    [14, 20, 'good'],
    [13.99, 20, 'ok'],
    [10, 20, 'ok'],
    [9.99, 20, 'low'],
    [7, 10, 'good'],
    [0, 0, 'low'],
  ])('of %d out of %d is %s', (value, outOf, tone) => {
    expect(gradeTone(value, outOf)).toBe(tone);
  });

  it.each(TONES)('can be read on its tint and on a white card (%s)', (tone) => {
    const { color, backgroundColor } = GRADE_TONES[tone];

    expect(contrast(color, backgroundColor)).toBeGreaterThanOrEqual(READABLE);
    expect(contrast(color, '#ffffff')).toBeGreaterThanOrEqual(READABLE);
  });
});
