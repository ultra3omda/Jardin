'use client';

import type { ReactNode } from 'react';

import { usePathname } from '@/i18n/routing';
import { cn } from '@/lib/utils';

import { MessagesClient } from './messages-client';

/** Where the identifier of a conversation stands in `/messages/<id>`. */
const ID_SEGMENT = 2;

/** The conversation that the address opens, if any. */
function useOpenConversation(): string | undefined {
  return usePathname().split('/')[ID_SEGMENT] || undefined;
}

/**
 * The list and the conversation side by side from 1024 pixels: reading one does not leave the
 * page. Under that width there is room for one of them only: the list, or the conversation the
 * address opens.
 */
export function MessagesFrame({ children }: { children: ReactNode }): JSX.Element {
  const openId = useOpenConversation();
  const isReading = openId !== undefined;
  return (
    <div data-fills-screen className="flex h-full min-h-0 gap-6">
      <div
        className={cn(
          'min-h-0 w-full flex-col lg:flex lg:w-[22rem] lg:shrink-0',
          isReading ? 'hidden' : 'flex',
        )}
      >
        <MessagesClient openId={openId} />
      </div>
      <div className={cn('min-h-0 min-w-0 flex-1 lg:block', !isReading && 'hidden')}>
        {children}
      </div>
    </div>
  );
}
