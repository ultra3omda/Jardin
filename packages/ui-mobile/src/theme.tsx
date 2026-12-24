import { createContext, useContext, type ReactNode } from 'react';
import { colors } from './tokens/colors';
import { behindTitle, darken, readable, readableOn, tintOf } from './tokens/contrast';

/**
 * Runtime theme = the per-tenant accent colors. Everything structural (ink,
 * paper, surface, line, the Médina teal/gold chrome) stays in the static
 * tokens; only the PRIMARY brand colour adapts per establishment (white-label).
 */
export interface Theme {
  /** Main accent: what is filled with it (buttons, FAB, badges) and what decorates. */
  primary: string;
  /** The accent as a text or a small icon on a light surface: links, active tab. */
  primaryText: string;
  /** Darkened primary — hero blocks. */
  primaryDark: string;
  /** Very light primary — active pill / tinted surfaces. */
  primaryTint: string;
  /** Readable text/icon colour on top of `primary`. */
  onPrimary: string;
}

// ─── default (Médina) + builder ─────────────────────────────────────────────

/** The default app accent when a tenant has no custom brand. */
export const DEFAULT_THEME: Theme = {
  primary: colors.action,
  primaryText: colors.action,
  primaryDark: colors.ambre[700],
  primaryTint: colors.ambre[50],
  onPrimary: colors.white,
};

/** White-label default (indigo) — treated as "no custom brand" on mobile. */
const WHITE_LABEL_DEFAULT_PRIMARY = '#4f46e5';

/**
 * Build the runtime theme from a tenant's primary colour. Falls back to the
 * Médina default when the colour is missing/invalid OR is the platform's
 * indigo default (i.e. the tenant never customised its brand).
 */
export function buildTheme(primaryColor?: string | null): Theme {
  const isHex = typeof primaryColor === 'string' && /^#[0-9a-f]{6}$/i.test(primaryColor);
  if (!isHex || primaryColor!.toLowerCase() === WHITE_LABEL_DEFAULT_PRIMARY) {
    return DEFAULT_THEME;
  }
  const primary = primaryColor as string;
  return {
    primary,
    primaryText: readable(primary),
    primaryDark: behindTitle(darken(primary, 0.34)),
    primaryTint: tintOf(primary),
    onPrimary: readableOn(primary),
  };
}

const ThemeContext = createContext<Theme>(DEFAULT_THEME);

/** Active accent theme. Safe to call without a provider (returns the default). */
export function useTheme(): Theme {
  return useContext(ThemeContext);
}

export function ThemeProvider({ value, children }: { value: Theme; children: ReactNode }) {
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
