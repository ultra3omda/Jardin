'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';

/**
 * Closes a message that stays on the page until it is read: what became of the instalments, what
 * is left to invoice. A square of 44 pixels, which takes no more room in the message than its
 * cross.
 */
export function CloseMessage({ onClose }: { onClose: () => void }) {
  const t = useTranslations('common');
  return (
    <button
      type="button"
      aria-label={t('closeMessage')}
      onClick={onClose}
      className="-my-3 -me-3 flex h-11 w-11 items-center justify-center rounded-md hover:bg-card focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <X className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
