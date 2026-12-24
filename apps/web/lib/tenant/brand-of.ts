import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';

import type { AuthTenant } from '@/lib/auth/types';

/** The look of a school: what it chose, over that of Klasso. */
export function brandOf(school: Pick<AuthTenant, 'brand'> | null): TenantBrand {
  return { ...DEFAULT_BRAND, ...(school?.brand as Partial<TenantBrand> | null) };
}
