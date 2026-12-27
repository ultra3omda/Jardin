import { describe, expect, it } from 'vitest';

import { CATEGORY_COLOURS } from '@/lib/ui/category-colours';

/** What WCAG 2.1 AA asks of a text. */
const READABLE = 4.5;

function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

function contrast(text: string, background: string): number {
  const [light, dark] = [luminance(text), luminance(background)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

describe('The eight tints of the timetable', () => {
  it.each(Object.entries(CATEGORY_COLOURS))(
    'tint %s is read at 4.5:1: a lesson is written in the ink of its tint',
    (_, tint) => {
      expect(contrast(tint.ink, tint.DEFAULT)).toBeGreaterThanOrEqual(READABLE);
    },
  );
});
