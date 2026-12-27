import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  CATEGORY_TINTS,
  PALETTE,
  SEMANTIC_COLORS,
  STATUS_COLORS,
  STATUS_ROLES,
} from './design-tokens';
import { DEFAULT_BRAND } from './tenant-brand';

const TEXT = 4.5;
const SHAPE = 3;

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

interface Written {
  $value: string;
}

const HERE = dirname(fileURLToPath(import.meta.url));
const DESIGN = resolve(HERE, '../../../design-system/klasso/tokens.json');

describe('The colours of Klasso', () => {
  it('are the ones of the design system, shade for shade', () => {
    const written = JSON.parse(readFileSync(DESIGN, 'utf8')) as {
      primitive: { color: Record<string, Record<string, Written>> };
    };
    const designed = Object.fromEntries(
      Object.entries(written.primitive.color).map(([family, shades]) => [
        family,
        Object.fromEntries(
          Object.entries(shades).map(([shade, { $value }]) => [shade, $value.toLowerCase()]),
        ),
      ]),
    );
    expect(PALETTE).toEqual(designed);
  });

  it('act with the colour a school falls back on', () => {
    expect(DEFAULT_BRAND.primaryColor).toBe(SEMANTIC_COLORS.actionPrimary);
    expect(DEFAULT_BRAND.emailHeaderColor).toBe(SEMANTIC_COLORS.actionPrimary);
  });

  const SURFACES = [
    SEMANTIC_COLORS.surfacePage,
    SEMANTIC_COLORS.surfaceCard,
    SEMANTIC_COLORS.surfaceSunken,
  ];

  it.each([
    ['the text', SEMANTIC_COLORS.textDefault],
    ['a hint', SEMANTIC_COLORS.textMuted],
    ['a link', SEMANTIC_COLORS.actionPrimary],
  ])('let %s be read on the page, on a card and on a table header', (_, colour) => {
    for (const surface of SURFACES) expect(contrast(colour, surface)).toBeGreaterThanOrEqual(TEXT);
  });

  it('let a button and the side menu be read', () => {
    const { textOnPrimary, actionPrimary, actionPrimaryHover, surfaceNav } = SEMANTIC_COLORS;
    expect(contrast(textOnPrimary, actionPrimary)).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(textOnPrimary, actionPrimaryHover)).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(SEMANTIC_COLORS.textOnNav, surfaceNav)).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(SEMANTIC_COLORS.textOnNavMuted, surfaceNav)).toBeGreaterThanOrEqual(TEXT);
  });

  it('show where a field is', () => {
    const { borderControl, surfaceCard, surfacePage } = SEMANTIC_COLORS;
    expect(contrast(borderControl, surfaceCard)).toBeGreaterThanOrEqual(SHAPE);
    expect(contrast(borderControl, surfacePage)).toBeGreaterThanOrEqual(SHAPE);
  });

  it('tell eight categories apart, each with a text that can be read', () => {
    expect(new Set(CATEGORY_TINTS.map(({ bg }) => bg)).size).toBe(CATEGORY_TINTS.length);
    for (const { bg, ink } of CATEGORY_TINTS)
      expect(contrast(ink, bg)).toBeGreaterThanOrEqual(TEXT);
  });

  describe.each(STATUS_ROLES)('for a status that is %s', (role) => {
    const { fg, bg, dot, solid, onSolid } = STATUS_COLORS[role];

    it('let its word be read on its chip and on a card', () => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(TEXT);
      expect(contrast(fg, SEMANTIC_COLORS.surfaceCard)).toBeGreaterThanOrEqual(TEXT);
      expect(contrast(fg, SEMANTIC_COLORS.surfacePage)).toBeGreaterThanOrEqual(TEXT);
    });

    it('let its dot be seen on a card', () => {
      expect(contrast(dot, SEMANTIC_COLORS.surfaceCard)).toBeGreaterThanOrEqual(SHAPE);
    });

    it('let its filled chip be read', () => {
      expect(contrast(onSolid, solid)).toBeGreaterThanOrEqual(TEXT);
    });
  });
});
