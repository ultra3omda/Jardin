/**
 * Tenant white-label branding contract. JSONB on Tenant.brand, which holds only what
 * the school chose: read it with `brandOf`, which completes it with the look of Klasso.
 *
 * Spec  : docs/superpowers/specs/2026-05-22-tenant-white-label-app-provisioning.md
 * Plan  : docs/superpowers/plans/2026-05-22-v1.6-white-label-runtime.md
 */

export interface TenantBrand {
  /** Bouton/lien principal, hex #RRGGBB */
  primaryColor: string;
  /** Hover/pressed du primary, hex #RRGGBB */
  primaryHover: string;
  /** Secondary / accent, hex #RRGGBB */
  secondaryColor: string;
  /** Couleur d'en-tête email Resend, hex #RRGGBB */
  emailHeaderColor: string;
  /** URL absolue du logo dans R2 bucket public-read, null = pas de logo */
  logoUrl: string | null;
  /** URL absolue du favicon dans R2, null = utiliser /favicon.ico */
  faviconUrl: string | null;
  /** V11 — domaine custom type 'portail.ecole-xyz.fr'. Ignoré en V1.6. */
  customDomain: string | null;
}

/** The look of Klasso itself: the colours of the web app (`globals.css`, docs/design-system.md). */
export const DEFAULT_BRAND: TenantBrand = {
  primaryColor: '#0b7375',
  primaryHover: '#095e60',
  secondaryColor: '#f2f7f8',
  emailHeaderColor: '#0b7375',
  logoUrl: null,
  faviconUrl: null,
  customDomain: null,
};

/**
 * What stood in its place until December 2026. It was written whole in the database for a school
 * that had only added its logo: nobody chose these colours.
 */
const FORMER_COLOURS = {
  primaryColor: '#4f46e5',
  primaryHover: '#4338ca',
  secondaryColor: '#1e1b4b',
  emailHeaderColor: '#4f46e5',
} as const;

const isColour = (field: string): field is keyof typeof FORMER_COLOURS => field in FORMER_COLOURS;

/**
 * The look of a school: what it chose, over that of Klasso.
 *
 * @param stored `Tenant.brand` as the database keeps it. A colour that no page could paint with is
 * left out rather than breaking every page of the school.
 */
export function brandOf(stored: unknown): TenantBrand {
  const kept = (stored ?? {}) as Record<string, unknown>;
  const chosen = Object.keys(DEFAULT_BRAND).flatMap((field) => {
    const value = kept[field];
    const isChosen = isColour(field)
      ? isHexColor(value) && value !== FORMER_COLOURS[field]
      : typeof value === 'string';
    return isChosen ? [[field, value] as const] : [];
  });
  return { ...DEFAULT_BRAND, ...Object.fromEntries(chosen) };
}

/**
 * Convert #RRGGBB to a shadcn-compatible HSL triplet "H S% L%" (no `hsl()`).
 * shadcn CSS uses `hsl(var(--primary) / <alpha-value>)`, so the var
 * must contain the triplet, not a wrapped hsl(...).
 *
 * Throws on invalid hex — caller MUST validate beforehand.
 */
export function hexToHslTriplet(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`hexToHslTriplet: invalid hex "${hex}"`);
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/** True iff string matches /^#[0-9a-f]{6}$/i. */
export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

/** Relative luminance of WCAG: from 0 (black) to 1 (white). */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Black or white, whichever is read best on `background`: a school picks any colour. */
export function textOn(background: string): string {
  const light = luminance(background) + 0.05;
  return 1.05 / light >= light / 0.05 ? '#ffffff' : '#000000';
}
