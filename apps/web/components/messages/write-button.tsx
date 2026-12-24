'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { Button, type ButtonProps } from '@/components/ui/button';
import { useRouter } from '@/i18n/routing';
import { openConversation } from '@/lib/api/messaging';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

interface Props extends Pick<ButtonProps, 'variant'> {
  /** The account to write to. */
  to: string;
  name: string;
}

/** Leads from somebody's name to the conversation with them, opened when there was none. */
export function WriteButton({ to, name, variant = 'outline' }: Props) {
  const t = useTranslations('conversations');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const toast = useToast();
  const errorText = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const open = useMutation({
    mutationFn: () => openConversation(requireToken(accessToken), to),
    onError: (error) => toast.error(errorText(error)),
  });

  function write(): void {
    // Given to `mutate`, it is not called for somebody who went to another page meanwhile.
    open.mutate(undefined, { onSuccess: ({ id }) => router.push(`/messages/${id}`) });
  }

  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      aria-label={tCommon('labelled', { label: t('write'), value: name })}
      disabled={open.isPending}
      onClick={write}
    >
      {t('write')}
    </Button>
  );
}
