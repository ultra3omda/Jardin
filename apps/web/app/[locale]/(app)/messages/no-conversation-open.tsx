'use client';

import { MessagesSquare } from 'lucide-react';
import { useTranslations } from 'next-intl';

/**
 * Beside the list, from 1024 pixels, while no conversation is open: where the one that is chosen
 * will be read. A dashed outline: it is a place, not a thing.
 */
export function NoConversationOpen(): JSX.Element {
  const t = useTranslations('conversations');
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-control px-6 text-center">
      <span
        aria-hidden="true"
        className="flex h-16 w-16 items-center justify-center rounded-full bg-sunken text-muted-foreground"
      >
        <MessagesSquare className="h-8 w-8" />
      </span>
      <p className="text-base font-semibold text-foreground">{t('chooseOne')}</p>
      <p className="max-w-[22rem] text-sm text-muted-foreground">{t('chooseOneText')}</p>
    </div>
  );
}
