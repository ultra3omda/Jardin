import { GRADE_TONES, gradeTone, type GradeTone } from '../grade-tone';
import { READABLE, contrast } from './contrast';

const TONES = Object.keys(GRADE_TONES) as GradeTone[];

/** Its place on the wheel of colours, in degrees: 0 is red. */
function hueOf(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const degrees =
    Math.atan2(Math.sqrt(3) * (green - blue), 2 * red - green - blue) * (180 / Math.PI);
  return (degrees + 360) % 360;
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

  // The coral of the brand looks red: a family took 13 out of 20 for a failure.
  it('of a passing average is not the red of a failing one', () => {
    expect(hueOf(GRADE_TONES.low.color)).toBeCloseTo(0, 0);
    expect(hueOf(GRADE_TONES.ok.color)).toBeGreaterThan(20);
  });
});
