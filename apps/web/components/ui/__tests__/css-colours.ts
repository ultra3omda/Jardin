/** Reads the colour notations of `globals.css` in tests: everything ends up as #rrggbb. */

type Rgb = [number, number, number];

function toHex(rgb: number[]): string {
  const bytes = rgb.map((value) => Math.round(Math.min(1, Math.max(0, value)) * 255));
  return `#${bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

function hexToRgb(hex: string): Rgb {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255) as Rgb;
}

/** `181 83% 25%`, as in `hsl(var(--primary))`. */
export function hslTripletToHex(triplet: string): string {
  const [hue, saturation, lightness] = triplet.split(/\s+/).map(parseFloat);
  const s = saturation / 100;
  const l = lightness / 100;
  const amplitude = s * Math.min(l, 1 - l);
  return toHex(
    [0, 8, 4].map((offset) => {
      const k = (offset + hue / 30) % 12;
      return l - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    }),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two colours: from 1 (the same) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** What the eye sees when `top` is painted with that opacity over `under`. */
export function paintOver(top: string, opacity: number, under: string): string {
  const below = hexToRgb(under);
  return toHex(hexToRgb(top).map((value, i) => value * opacity + below[i] * (1 - opacity)));
}
