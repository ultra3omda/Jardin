import { create } from 'zustand';
import { DEFAULT_BRAND, brandOf, type TenantBrand } from '@ecole-saas/shared';

interface TenantState {
  slug: string | null;
  name: string | null;
  brand: TenantBrand;
  /** `brand` is what the school chose, as the server keeps it. */
  setTenant: (slug: string, name: string, brand: unknown) => void;
  clear: () => void;
}

export const useTenantStore = create<TenantState>((set) => ({
  slug: null,
  name: null,
  brand: DEFAULT_BRAND,
  setTenant: (slug, name, brand) => set({ slug, name, brand: brandOf(brand) }),
  clear: () => set({ slug: null, name: null, brand: DEFAULT_BRAND }),
}));
