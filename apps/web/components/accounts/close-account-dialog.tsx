'use client';

import { whose } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { ConfirmAction } from '@/components/crud/confirm-action';

interface Props {
  /** Whose account it is. */
  name: string;
  /** What the person loses, and what is kept. */
  consequence: string;
  close: (token: string) => Promise<unknown>;
  /** The kinds of data read again afterwards. */
  refresh: readonly string[];
  onClose: () => void;
}

/** Asks before somebody can no longer sign in. `ReopenButton` is the way back. */
export function CloseAccountDialog({ name, consequence, close, refresh, onClose }: Props) {
  const t = useTranslations('accounts');
  return (
    <ConfirmAction
      title={t('closeQuestion', whose(name))}
      description={consequence}
      confirmLabel={t('close')}
      destructive
      action={close}
      refresh={refresh}
      done={t('nowClosed', whose(name))}
      onClose={onClose}
    />
  );
}
