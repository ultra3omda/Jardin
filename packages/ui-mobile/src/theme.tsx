import { createContext, useContext, type ReactNode } from 'react';
import { semantic } from './tokens/colors';
import { behindTitle, darken, readable, readableOn, tintOf } from './tokens/contrast';

/**
 * Runtime theme = the colour that acts. Paper, ink and the six status colours stay in the static
 * tokens; only the action colour adapts per establishment (white-label).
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

// ─── default (Klasso) + builder ─────────────────────────────────────────────

/** The colour of the app for a school that chose none: the teal of Klasso, as on the site. */
export const DEFAULT_THEME: Theme = {
  primary: semantic.action,
  primaryText: semantic.action,
  primaryDark: semantic.actionPressed,
  primaryTint: semantic.actionSoft,
  onPrimary: readableOn(semantic.action),
};

/** The theme painted with the colour of a school; that of Klasso without a colour. */
export function buildTheme(primary?: string | null): Theme {
  if (!primary || !/^#[0-9a-f]{6}$/i.test(primary)) return DEFAULT_THEME;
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
