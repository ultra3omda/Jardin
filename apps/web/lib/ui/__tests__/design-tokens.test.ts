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
  hexToHslTriplet,
} from '@ecole-saas/shared';

import { hslTripletToHex } from '../../../components/ui/__tests__/css-colours';
import tailwindConfig from '../../../tailwind.config';
import { CATEGORY_COLOURS } from '../category-colours';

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

describe('The names of before are gone', () => {
  it('no variable carries the colours of V7 « Médina » any more', () => {
    const left = Object.keys(vars).filter((name) =>
      /^(navy|ambre|ink|paper|surface$|(success|info|danger)-\d)/.test(name),
    );
    expect(left).toEqual([]);
  });

  it('Tailwind is given neither them nor a family repainted', () => {
    const given = Object.keys((tailwindConfig.theme?.extend?.colors ?? {}) as object);
    const old = ['navy', 'ambre', 'ink', 'paper', 'surface', 'slate', 'green', 'red', 'teal'];
    expect(given.filter((name) => old.includes(name))).toEqual([]);
  });
});
