import { useCallback, useEffect, useState } from 'react';

import { getTenantBrand } from '@/lib/api/tenant';
import { deleteTenantSlug, getSavedTenantSlug } from '@/lib/auth/secure-storage';
import { reportError } from '@/lib/log';
import { useTenantStore } from './store';

/**
 * The school whose code was given on this device, or picked among several at an earlier login.
 * The login is sent to it and wears its name and colours, even after the app was closed.
 */
export function useChosenSchool() {
  const [slug, setSlug] = useState<string | null>(null);
  const name = useTenantStore((s) => s.name);

  useEffect(() => {
    void getSavedTenantSlug().then((saved) => {
      setSlug(saved);
      if (saved) void dressAs(saved);
    });
  }, []);

  const forget = useCallback(async () => {
    await deleteTenantSlug();
    useTenantStore.getState().clear();
    setSlug(null);
  }, []);

  return { slug, name: name ?? slug, forget };
}

/** The login works without the name and the colours: nothing to say when they cannot be read. */
async function dressAs(slug: string): Promise<void> {
  if (useTenantStore.getState().slug === slug) return;
  try {
    const { name, brand } = await getTenantBrand(slug);
    const isStillChosen = (await getSavedTenantSlug()) === slug;
    if (isStillChosen) useTenantStore.getState().setTenant(slug, name, brand);
  } catch (error) {
    reportError('brand of the school', error);
  }
}
