import { GRADE_TONES, gradeTone, type GradeTone } from '../grade-tone';

const READABLE = 4.5;
const TONES = Object.keys(GRADE_TONES) as GradeTone[];

/** Relative luminance of a #rrggbb colour (WCAG 2.1). */
function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((part) => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: string, other: string): number {
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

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
