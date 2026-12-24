import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';

import { API_URL } from '@/lib/api/upstream';

export interface PublicBrand {
  /** `null` while the API does not answer: nobody knows whose address it is. */
  name: string | null;
  brand: TenantBrand;
}

/** The API answers with the same delay, in its `Cache-Control`. */
const FRESH_SECONDS = 300;

const UNKNOWN: PublicBrand = { name: null, brand: DEFAULT_BRAND };

/**
 * The name and the colours of a school, as anybody may see them. `null` when no school has this
 * code. When the API does not answer, the page still opens, in the colours of Klasso.
 *
 * Plain `fetch` on purpose, not `upstreamFetch`: the answer is kept and shared between
 * visitors, so it must not depend on who asked first.
 */
export async function getTenantBrand(slug: string): Promise<PublicBrand | null> {
  try {
    const res = await fetch(`${API_URL}/api/public/tenant-brand/${encodeURIComponent(slug)}`, {
      next: { revalidate: FRESH_SECONDS, tags: [`tenant-brand:${slug}`] },
    });
    if (res.status === 404) return null;
    return res.ok ? ((await res.json()) as PublicBrand) : UNKNOWN;
  } catch {
    return UNKNOWN;
  }
}
