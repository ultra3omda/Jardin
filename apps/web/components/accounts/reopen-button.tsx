'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

interface Props {
  /** Whose account it is. */
  name: string;
  reopen: (token: string) => Promise<unknown>;
  /** The kinds of data read again afterwards. */
  refresh: readonly string[];
  /** What is said afterwards, when it is not that they can sign in again. */
  done?: string;
}

/** Gives a closed account its access back. */
export function ReopenButton({ name, reopen, refresh, done }: Props) {
  const t = useTranslations('accounts');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const toast = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const run = useMutation({
    mutationFn: () => reopen(requireToken(accessToken)),
    onSuccess: () => {
      refresh.forEach((kind) => void queryClient.invalidateQueries({ queryKey: [kind] }));
      toast.success(done ?? t('nowOpen', { name }));
    },
    onError: (error) => toast.error(errorText(error)),
  });

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-label={tCommon('labelled', { label: t('reopen'), value: name })}
      disabled={run.isPending}
      onClick={() => run.mutate()}
    >
      {t('reopen')}
    </Button>
  );
}
