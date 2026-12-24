import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { TenantBrand } from '@ecole-saas/shared';
import { useAuthStore } from '@/lib/auth/store';
import i18n from '@/lib/i18n';
import { fetchApi } from './client';
import { pickAndUpload } from './pick-and-upload';

/** The look of a school. Mirrors apps/api/src/tenant-brand/tenant-brand.controller.ts. */
const PATH = '/api/admin/tenant/branding';

const BRANDING_KEY = ['branding'] as const;

/** The look of the school, as it is kept. */
export const useBranding = () =>
  useQuery({ queryKey: BRANDING_KEY, queryFn: () => fetchApi<TenantBrand>(PATH) });

/**
 * Changes the look of the school: what is left out stays as it is. It applies at once, because
 * the app is painted with the school of the session.
 */
export function useChangeBranding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<TenantBrand>) =>
      fetchApi<TenantBrand>(PATH, { method: 'PATCH', body: JSON.stringify(changes) }),
    onMutate: () => useAuthStore.getState().tenant?.id,
    onSuccess: (brand, _changes, schoolId) => {
      queryClient.setQueryData<TenantBrand>(BRANDING_KEY, brand);
      const { tenant, patchTenant } = useAuthStore.getState();
      if (tenant?.id === schoolId) patchTenant({ brand });
    },
  });
}

/** Every family loads the logo before it can sign in. */
const LARGEST_LOGO_KB = 500;
const BYTES_PER_KB = 1024;

function whatIsWrongWithLogo({ size }: File): string | null {
  const kb = Math.ceil(size / BYTES_PER_KB);
  if (kb <= LARGEST_LOGO_KB) return null;
  return i18n.t('settings.tooHeavy', { max: LARGEST_LOGO_KB, size: kb });
}

/** Web build only: sends the logo that the person chooses, and gives its address. */
export const pickAndUploadLogo = (): Promise<string | null> =>
  pickAndUpload({
    slotPath: `${PATH}/upload-url`,
    slot: { kind: 'logo' },
    accept: 'image/png,image/jpeg,image/svg+xml',
    whatIsWrong: whatIsWrongWithLogo,
    failure: i18n.t('settings.tryAgain'),
  });
