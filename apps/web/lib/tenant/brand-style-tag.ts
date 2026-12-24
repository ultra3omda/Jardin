import { type TenantBrand, hexToHslTriplet } from '@ecole-saas/shared';

// Colours below are the `H S% L%` triplets the browser paints: measuring the original
// hex value instead would miss the rounding, and with it a contrast close to the limit.
const WHITE = '0 0% 100%';
const BLACK = '0 0% 0%';
/** `--paper-50`, the darkest of the light surfaces a link is written on. */
const PAGE_BACKGROUND = '60 19% 95%';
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
 * V1.6 — Build the inline CSS string injected in <style> to override the
 * shadcn HSL variables for a tenant's brand. Used by both:
 *   - (app)/layout.tsx (post-auth, brand from getMeFromCookies)
 *   - (auth)/t/[slug]/layout.tsx (pre-auth, brand from public endpoint)
 *
 * A school picks any colour, so the ones that depend on it are computed: the text
 * on the buttons, and a readable shade for the links and the focus ring.
 *
 * Security: all 3 input colors must already match /^#[0-9a-f]{6}$/i
 * (server-side guarantee via class-validator UpdateBrandingDto + Zod
 * branding.schemas on web). hexToHslTriplet output is a numeric triplet
 * "H S% L%" with no special characters — XSS-safe inside <style>.
 */
export function buildBrandStyleTag(brand: TenantBrand): string {
  const primary = hexToHslTriplet(brand.primaryColor);
  const primaryHover = hexToHslTriplet(brand.primaryHover);
  const primaryText = readableAsText(primary);
  const secondary = hexToHslTriplet(brand.secondaryColor);
  return `:root { --primary: ${primary}; --primary-foreground: ${readableOn(primary)}; --primary-hover: ${primaryHover}; --primary-text: ${primaryText}; --ring: ${primaryText}; --secondary: ${secondary}; --secondary-foreground: ${readableOn(secondary)}; }`;
}
