'use client';

import type { TenantBrand } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

import { getBranding, resetBranding, updateBranding } from './client';

const BRANDING = ['branding'] as const;

/** The look of the school, as it is kept. */
export const useBranding = () => useResource(BRANDING, getBranding);

/**
 * Changes the look of the school, or goes back to that of Klasso with `null`. It applies at once:
 * the back-office is painted with the school of the session.
 */
export function useChangeBranding() {
  const token = useAuthStore((s) => s.accessToken);
  const client = useQueryClient();

  return useMutation({
    mutationFn: (changes: Partial<TenantBrand> | null) =>
      changes ? updateBranding(requireToken(token), changes) : resetBranding(requireToken(token)),
    onMutate: () => useAuthStore.getState().tenant?.id,
    onSuccess: (brand, _changes, schoolId) => {
      client.setQueryData<TenantBrand>(BRANDING, brand);
      useAuthStore.setState(({ tenant }) =>
        tenant && tenant.id === schoolId ? { tenant: { ...tenant, brand: { ...brand } } } : {},
      );
    },
  });
}
