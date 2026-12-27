import { DEFAULT_BRAND, type TenantBrand, brandOf, hexToHslTriplet } from '@ecole-saas/shared';

// Colours below are the `H S% L%` triplets the browser paints: measuring the original
// hex value instead would miss the rounding, and with it a contrast close to the limit.
const WHITE = '0 0% 100%';
const BLACK = '0 0% 0%';
/** `--surface-sunken`, the darkest of the light surfaces a link is written on. */
const PAGE_BACKGROUND = '43.6 28.2% 92.4%';
/** Above the 4.5 of WCAG, because chips write the colour on a 10% tint of itself. */
const LINK_CONTRAST = 5;

function luminance(triplet: string): number {
  const [hue, saturation, lightness] = triplet.split(' ').map(parseFloat);
  const l = lightness / 100;
  const amplitude = (saturation / 100) * Math.min(l, 1 - l);
  const [r, g, b] = [0, 8, 4].map((offset) => {
    const k = (offset + hue / 30) % 12;
    const value = l - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio: from 1 (the same colour) to 21 (black on white). */
function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** Text colour of a button filled with `background`: one of the two always reaches 4.5. */
function readableOn(background: string): string {
  return contrast(WHITE, background) >= contrast(BLACK, background) ? WHITE : BLACK;
}

/** `color` as a link on a light surface, darkened only as much as reading requires. */
function readableAsText(color: string): string {
  const [hue, saturation, lightness] = color.split(' ');
  for (let l = parseFloat(lightness); l > 0; l -= 1) {
    const shade = `${hue} ${saturation} ${l}%`;
    if (contrast(shade, PAGE_BACKGROUND) >= LINK_CONTRAST) return shade;
  }
  return BLACK;
}

/**
 * A school picks any colour, so the ones that depend on it are computed: the text
 * on the buttons, and a readable shade for the links and the focus ring.
 */
function primaryColours(hex: string) {
  const primary = hexToHslTriplet(hex);
  const link = readableAsText(primary);
  return {
    primary,
    'primary-foreground': readableOn(primary),
    'primary-text': link,
    ring: link,
  };
}

function secondaryColours(hex: string) {
  const secondary = hexToHslTriplet(hex);
  return { secondary, 'secondary-foreground': readableOn(secondary) };
}

/** The colours a school chose, and those that follow from them: `primary` → `181 83% 25%`. */
function chosenColours({ primaryColor, secondaryColor }: TenantBrand): Record<string, string> {
  return {
    ...(primaryColor === DEFAULT_BRAND.primaryColor ? {} : primaryColours(primaryColor)),
    ...(secondaryColor === DEFAULT_BRAND.secondaryColor ? {} : secondaryColours(secondaryColor)),
  };
}

/**
 * What a <style> holds to paint the pages in the colours of a school, over those of
 * `globals.css`: a colour that the school did not choose is not written at all.
 *
 * It only ever holds numbers: `hexToHslTriplet` refuses anything that is not a colour, and
 * `brandOf` leaves it out before.
 */
export function buildBrandStyleTag(brand: TenantBrand): string {
  const written = Object.entries(chosenColours(brand)).map(
    ([name, triplet]) => ` --${name}: ${triplet};`,
  );
  return `:root {${written.join('')} }`;
}

/** The properties that paint one element in the colours of a school, before they are saved. */
export type BrandVariables = Record<`--${string}`, string>;

/**
 * The same colours for the `style` of one element: a preview shows them as the pages will,
 * darkened text included, while the rest of the page keeps its own.
 */
export function brandVariables(brand: TenantBrand): BrandVariables {
  // A school keeps only what it chose: `brandOf` gives the rest the colours of Klasso, and leaves
  // out what is not a colour, so that a preview never breaks the page it is on.
  return Object.fromEntries(
    Object.entries(chosenColours(brandOf(brand))).map(([name, triplet]) => [`--${name}`, triplet]),
  );
}

/** Whether a school's colour is too pale to be read as it is: its text is then darkened. */
export function isDarkened(variables: BrandVariables): boolean {
  const {
    '--primary': chosen,
    '--primary-text': link,
    '--primary-foreground': onButton,
  } = variables;
  return chosen !== undefined && (link !== chosen || onButton === BLACK);
}
