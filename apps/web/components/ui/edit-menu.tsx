'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { RowMenu, type RowAction } from './row-menu';

interface Props {
  /** What is corrected or deleted: « Mouna Ayadi ». */
  name: string;
  onEdit: () => void;
  /** Left out for whoever may not. */
  onDelete?: () => void;
  /** What else can be done with it, between the two. */
  others?: readonly (RowAction | false)[];
  className?: string;
}

/** The menu of what the school wrote itself: it can be corrected, and deleted (ADR 0023). */
export function EditMenu({ name, onEdit, onDelete, others = [], className }: Props) {
  const t = useTranslations('common');
  return (
    <RowMenu
      name={name}
      className={className}
      actions={[
        { label: t('edit'), icon: Pencil, onSelect: onEdit },
        ...others,
        onDelete && { label: t('delete'), icon: Trash2, onSelect: onDelete, isDestructive: true },
      ]}
    />
  );
}
