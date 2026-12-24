'use client';

import type { QueryKey } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { ConfirmAction } from './confirm-action';

export interface DeleteDialogProps<T> {
  /** What is about to be removed; `null` while nothing is asked. */
  item: T | null;
  /** The question, with the name of the item: "Supprimer « Ligne Nord » ?". */
  title: (item: T) => string;
  /** What will no longer be there, and for whom. */
  consequence: (item: T) => string;
  remove: (token: string, item: T) => Promise<unknown>;
  /** Said once it is done: "Ligne supprimée.". */
  done: string;
  /** The lists that showed the item. */
  refresh: QueryKey[];
  onClose: () => void;
}

/** Asks before removing an entry of a list, then removes it and says how it went. */
export function DeleteDialog<T>({
  item,
  title,
  consequence,
  remove,
  ...afterwards
}: DeleteDialogProps<T>) {
  const t = useTranslations('common');
  if (item === null) return null;
  return (
    <ConfirmAction
      destructive
      title={title(item)}
      description={consequence(item)}
      confirmLabel={t('delete')}
      action={(token) => remove(token, item)}
      {...afterwards}
    />
  );
}
