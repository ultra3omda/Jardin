'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

interface Props {
  count: number;
  onClear: () => void;
  /** What can be done with them all. */
  children: ReactNode;
}

/** Appears over a list once some of its lines are chosen, with what can be done with them all. */
export function BulkActionBar({ count, onClear, children }: Props) {
  const t = useTranslations('common');
  if (count === 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-[calc(var(--notice-height,0px)+0.5rem)] z-10 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-navy-900 px-4 py-2.5 text-sm text-white shadow-lg"
    >
      <span className="font-medium">{t('selected', { count })}</span>
      <div className="ms-auto flex items-center gap-2">{children}</div>
      <button type="button" onClick={onClear} className="text-xs text-white/70 hover:text-white">
        {t('clearSelection')}
      </button>
    </div>
  );
}
