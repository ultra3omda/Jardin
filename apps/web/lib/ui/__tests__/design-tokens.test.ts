/**
 * Guard test — design system V8 « Liaison » (ADR 0020, @ecole-saas/shared).
 *
 * Locks the CSS variables of the site (app/globals.css) and the ramps that repaint the colour
 * families of Tailwind against the shared contract, which the mobile app is checked against too.
 * It reads the raw `--token: value;` declarations, so a drift in globals.css fails CI.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  CATEGORY_TINTS,
  RADIUS_PX,
  SEMANTIC_COLORS,
  STATUS_COLORS,
  STATUS_ROLES,
  V7_ALIASES,
  hexToHslTriplet,
} from '@ecole-saas/shared';

import { hslTripletToHex } from '../../../components/ui/__tests__/css-colours';
import tailwindConfig from '../../../tailwind.config';
import { CATEGORY_COLOURS, PALETTE_ALIASES, STATUS_RAMPS } from '../palette-aliases';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(resolve(here, '../../../app/globals.css'), 'utf8');
const rootStart = css.indexOf(':root {');
const root = css.slice(rootStart, css.indexOf('}', rootStart));

/** Every `--name: value;` of the first `:root` block. */
const vars = Object.fromEntries(
  Array.from(root.matchAll(/--([\w-]+):\s*([^;]+);/g), ([, name, value]) => [name, value.trim()]),
);

/** `surfaceNavActive` → `surface-nav-active`. */
const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

describe('The CSS variables of the site follow the shared contract', () => {
  it.each(Object.entries(SEMANTIC_COLORS).filter(([name]) => name !== 'textOnPrimary'))(
    '%s',
    (name, value) => {
      expect(vars[kebab(name)]).toBe(value);
    },
  );

  describe.each(STATUS_ROLES)('status %s', (role) => {
    it.each(Object.entries(STATUS_COLORS[role]))('%s', (part, value) => {
      expect(vars[`status-${role}-${kebab(part)}`]).toBe(value);
    });
  });

  it('shapes', () => {
    expect(vars['radius-mark']).toBe(`${RADIUS_PX.mark}px`);
    expect(vars['radius-control']).toBe(`${RADIUS_PX.control}px`);
    expect(vars['radius-container']).toBe(`${RADIUS_PX.container}px`);
    expect(vars['radius-floating']).toBe(`${RADIUS_PX.floating}px`);
  });

  it('the colour that acts, which a school replaces', () => {
    expect(vars.primary).toBe(hexToHslTriplet(SEMANTIC_COLORS.actionPrimary));
    expect(vars.ring).toBe(vars.primary);
  });

  it.each([
    ['background', SEMANTIC_COLORS.surfaceCard],
    ['card', SEMANTIC_COLORS.surfaceCard],
    ['popover', SEMANTIC_COLORS.surfaceCard],
    ['foreground', SEMANTIC_COLORS.textDefault],
    ['card-foreground', SEMANTIC_COLORS.textDefault],
    ['muted', SEMANTIC_COLORS.surfaceSunken],
    ['muted-foreground', SEMANTIC_COLORS.textMuted],
    ['border', SEMANTIC_COLORS.borderHairline],
    ['input', SEMANTIC_COLORS.borderControl],
    ['destructive', STATUS_COLORS.negative.fg],
  ])('the name of shadcn --%s paints the same colour', (name, value) => {
    expect(hslTripletToHex(vars[name])).toBe(value);
  });
});

describe('What Tailwind is told to paint', () => {
  it('names only variables that the style sheet declares', () => {
    // A colour may be a function that Tailwind calls with the opacity of the class.
    const written = JSON.stringify(tailwindConfig.theme, (_, value: unknown) =>
      typeof value === 'function' ? (value as (o: object) => string)({}) : value,
    );
    const named = [
      ...new Set(Array.from(written.matchAll(/var\(--([\w-]+)\)/g), ([, name]) => name)),
    ];
    expect(named.length).toBeGreaterThan(40);
    expect(
      named.filter(
        (name) => !(name in vars) && !name.startsWith('font-') && !name.startsWith('radix-'),
      ),
    ).toEqual([]);
  });

  it('gives the eight categories the tints of the contract', () => {
    expect(Object.values(CATEGORY_COLOURS)).toEqual(
      CATEGORY_TINTS.map(({ bg, edge, ink }) => ({ DEFAULT: bg, edge, ink })),
    );
  });
});

describe('The names of V7 are aliases of the new colours', () => {
  const { navy, ink, ambre, status } = V7_ALIASES;

  it.each([
    ...[50, 300, 400, 500, 600, 700, 800, 900].map((shade) => [
      `navy-${shade}`,
      navy[shade as 900],
    ]),
    ...[300, 500, 700, 900].map((shade) => [`ink-${shade}`, ink[shade as 900]]),
    ...[50, 100, 200, 300, 400, 500, 600, 700].map((s) => [`ambre-${s}`, ambre[s as 700]]),
    ['ambre-action', ambre.action],
    ['paper-50', V7_ALIASES.paper50],
    ['paper-100', V7_ALIASES.paper100],
    ['surface', V7_ALIASES.surface],
    ['success-500', status.success500],
    ['success-100', status.success100],
    ['info-500', status.info500],
    ['info-100', status.info100],
    ['danger-500', status.danger500],
  ])('--%s', (name, value) => {
    expect(vars[name]).toBe(value);
  });
});

describe('A colour family of Tailwind is the ramp of one meaning', () => {
  it.each(['positive', 'caution', 'negative', 'info', 'rest'] as const)(
    '%s: 100 is the chip, 500 the dot, 700 the word',
    (role) => {
      expect(STATUS_RAMPS[role][100]).toBe(STATUS_COLORS[role].bg);
      expect(STATUS_RAMPS[role][500]).toBe(STATUS_COLORS[role].dot);
      expect(STATUS_RAMPS[role][700]).toBe(STATUS_COLORS[role].fg);
    },
  );

  it('teal is the colour that acts', () => {
    expect(STATUS_RAMPS.action[600]).toBe(SEMANTIC_COLORS.actionPrimary);
    expect(STATUS_RAMPS.action[100]).toBe(SEMANTIC_COLORS.actionPrimarySoft);
  });

  it('the greys are warm', () => {
    expect(PALETTE_ALIASES.slate).toBe(STATUS_RAMPS.neutral);
    expect(PALETTE_ALIASES.gray).toBe(STATUS_RAMPS.neutral);
    expect(STATUS_RAMPS.neutral[600]).toBe(SEMANTIC_COLORS.textMuted);
    expect(STATUS_RAMPS.neutral[900]).toBe(SEMANTIC_COLORS.textDefault);
  });

  it.each([
    ['green', 'emerald'],
    ['red', 'rose'],
    ['amber', 'yellow'],
    ['blue', 'sky'],
  ])('%s and %s, which pages used for the same state, are one colour', (one, other) => {
    expect(PALETTE_ALIASES[one]).toBe(PALETTE_ALIASES[other]);
  });
});
