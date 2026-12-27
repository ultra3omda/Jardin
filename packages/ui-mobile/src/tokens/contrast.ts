import { semantic, statusColors } from './colors';

/** Just above the 4.5 that WCAG asks for a text, because the shades are rounded. */
const READING = 4.6;
/** Share of white in the light tint of a colour: badges, active tab. */
const TINT = 0.86;
const DARKENING_STEP = 0.02;
const WHITE = '#ffffff';
const BLACK = '#000000';

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

function toHex(rgb: number[]): string {
  return `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
}

/** Mixes a `#rrggbb` colour toward black (amount 0..1). */
export function darken(hex: string, amount: number): string {
  return toHex(toRgb(hex).map((value) => value * (1 - amount)));
}

/** Mixes a `#rrggbb` colour toward white (amount 0..1). */
export function lighten(hex: string, amount: number): string {
  return toHex(toRgb(hex).map((value) => value + (255 - value) * amount));
}

/** The light shade on which a text in `readable(color)` stands: badges, active tab. */
export function tintOf(color: string): string {
  return lighten(color, TINT);
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((byte) => {
    const value = byte / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two `#rrggbb` colours: from 1 (the same) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

function darkenUntil(color: string, isDarkEnough: (shade: string) => boolean): string {
  for (let amount = 0; amount < 1; amount += DARKENING_STEP) {
    const shade = darken(color, amount);
    if (isDarkEnough(shade)) return shade;
  }
  return BLACK;
}

/**
 * The colour as a text on a card, on the page, on a table header or on its own tint: darkened
 * only if it must be.
 */
export function readable(color: string): string {
  const surfaces = [semantic.page, semantic.sunken, tintOf(color)];
  return darkenUntil(color, (shade) =>
    surfaces.every((surface) => contrastRatio(shade, surface) >= READING),
  );
}

/** The text of a button filled with this colour: one of the two can always be read. */
export function readableOn(background: string): string {
  return contrastRatio(WHITE, background) >= READING ? WHITE : BLACK;
}

/** The colour behind the title of the login, written in white and in pale gold. */
export function behindTitle(color: string): string {
  return darkenUntil(color, (shade) => contrastRatio(statusColors.caution.bg, shade) >= READING);
}
