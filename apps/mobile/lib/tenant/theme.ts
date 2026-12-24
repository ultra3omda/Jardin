import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';
import { buildTheme, type Theme } from '@klasso/ui-mobile';

/**
 * The colours of the app for a school. The one that chose no colour gets those of Klasso on a
 * phone, which are not those of the web site (docs/design-system.md, « Colours »).
 */
export function themeOf({ primaryColor }: Pick<TenantBrand, 'primaryColor'>): Theme {
  return buildTheme(primaryColor === DEFAULT_BRAND.primaryColor ? null : primaryColor);
}
