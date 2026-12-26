/**
 * Guard test — design system V8 « Liaison » (ADR 0019, @ecole-saas/shared).
 *
 * Locks the tokens of the mobile app (@klasso/ui-mobile) against the one contract the site is
 * checked against too: the two can no longer drift apart, which they had done for months
 * (teal buttons on the site, coral ones here).
 *
 * Imports the token files directly (not the package barrel) so Jest never loads
 * the RN component graph.
 */
import { BRAND_FONTS, SEMANTIC_COLORS, STATUS_COLORS, V7_ALIASES } from '@ecole-saas/shared';
import { DEFAULT_THEME } from '@klasso/ui-mobile/src/theme';
import { colors, semantic, statusColors } from '@klasso/ui-mobile/src/tokens/colors';
import { typography } from '@klasso/ui-mobile/src/tokens/typography';
import tailwind from '../../tailwind.config.js';

describe('The colours of the mobile app follow the shared contract', () => {
  it('paper, ink and outlines are those of the site', () => {
    expect(semantic).toMatchObject({
      page: SEMANTIC_COLORS.surfacePage,
      card: SEMANTIC_COLORS.surfaceCard,
      sunken: SEMANTIC_COLORS.surfaceSunken,
      night: SEMANTIC_COLORS.surfaceNav,
      text: SEMANTIC_COLORS.textDefault,
      textMuted: SEMANTIC_COLORS.textMuted,
      textDisabled: SEMANTIC_COLORS.textDisabled,
      hairline: SEMANTIC_COLORS.borderHairline,
      control: SEMANTIC_COLORS.borderControl,
      spark: SEMANTIC_COLORS.brandSpark,
      sparkSoft: SEMANTIC_COLORS.brandSparkSoft,
    });
  });

  it('the colour that acts is the teal of the site, no longer a coral', () => {
    expect(semantic.action).toBe(SEMANTIC_COLORS.actionPrimary);
    expect(semantic.actionPressed).toBe(SEMANTIC_COLORS.actionPrimaryActive);
    expect(semantic.actionSoft).toBe(SEMANTIC_COLORS.actionPrimarySoft);
    expect(DEFAULT_THEME.primary).toBe(SEMANTIC_COLORS.actionPrimary);
    expect(colors.action).toBe(SEMANTIC_COLORS.actionPrimary);
  });

  it('the six status meanings are those of the site', () => {
    expect(statusColors).toEqual(STATUS_COLORS);
  });

  describe('the names of V7 are aliases of the new colours', () => {
    it.each(['navy', 'ink', 'status', 'ambre', 'teal', 'gold', 'grape'] as const)('%s', (name) => {
      expect(colors[name]).toEqual(V7_ALIASES[name]);
    });

    it('paper, surface and line', () => {
      expect(colors.paper).toEqual({ 50: V7_ALIASES.paper50, 100: V7_ALIASES.paper100 });
      expect(colors.surface).toBe(V7_ALIASES.surface);
      expect(colors.line).toBe(V7_ALIASES.line);
    });
  });

  it('gives the classes of Tailwind the shades of the app', () => {
    const shades = tailwind.theme?.extend?.colors as Record<string, unknown>;
    // `brand` is the colour of the school, known once someone has signed in.
    expect({ ...colors, brand: shades.brand }).toMatchObject(shades);
  });

  describe('typography', () => {
    it('heading font is Fraunces (not the old Cormorant ghost)', () => {
      expect(typography.fontFamilyBrand).toContain(BRAND_FONTS.display); // "Fraunces"
      expect(typography.fontFamilyBrand).not.toMatch(/cormorant/i);
    });
  });
});
