/**
 * Guard test — design system V8 « Liaison » (ADR 0020, @ecole-saas/shared).
 *
 * Locks the tokens of the mobile app (@klasso/ui-mobile) against the one contract the site is
 * checked against too: the two can no longer drift apart, which they had done for months
 * (teal buttons on the site, coral ones here).
 *
 * Imports the token files directly (not the package barrel) so Jest never loads
 * the RN component graph.
 */
import { BRAND_FONTS, SEMANTIC_COLORS, STATUS_COLORS } from '@ecole-saas/shared';
import { DEFAULT_THEME } from '@klasso/ui-mobile/src/theme';
import { semantic, statusColors } from '@klasso/ui-mobile/src/tokens/colors';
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
  });

  it('the six status meanings are those of the site', () => {
    expect(statusColors).toEqual(STATUS_COLORS);
  });

  it('leaves one colour to the classes of Tailwind, that of the school', () => {
    expect(Object.keys(tailwind.theme?.extend?.colors ?? {})).toEqual(['brand']);
  });

  describe('typography', () => {
    it('heading font is Fraunces (not the old Cormorant ghost)', () => {
      expect(typography.fontFamilyBrand).toContain(BRAND_FONTS.display); // "Fraunces"
      expect(typography.fontFamilyBrand).not.toMatch(/cormorant/i);
    });
  });
});
