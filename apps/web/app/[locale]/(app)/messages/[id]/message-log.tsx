'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import type { Message } from '@/lib/api/messaging';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import type { Thread } from '@/lib/messaging/use-thread';
import { cn } from '@/lib/utils';

/** A browser rounds the place of what it scrolls: the end is reached a little before. */
const END_PX = 4;

interface Props {
  thread: Thread;
  /** The other person, for whoever does not see on which side a message is. */
  otherName: string;
  /** Still finding out who that is. */
  isLoading: boolean;
}

interface TimedMessage extends Message {
  time: string;
}

/** The messages, under the day they were written; opens on the latest one. */
export function MessageLog({ thread, otherName, isLoading }: Props): JSX.Element {
  const { messages } = thread;
  const t = useTranslations('conversations');
  const { longDay } = useFormats();
  const userId = useAuthStore((s) => s.user?.id);
  const clock = useSchoolClock();
  const days = useMemo(() => byDay(messages, clock), [messages, clock]);
  const { ref, onScroll } = useReadingPosition(messages);
  const isWaiting = isLoading || thread.isLoading;

  return (
    <div
      ref={ref}
      role="log"
      aria-label={t('title')}
      aria-busy={isWaiting || thread.isLoadingOlder}
      // Scrolled with the arrow keys.
      tabIndex={0}
      onScroll={onScroll}
      // Positioned: the `sr-only` names of the authors would otherwise lengthen the page.
      className="relative min-h-24 flex-1 overflow-y-auto bg-muted/20 px-4 py-6 [overflow-anchor:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      {isWaiting ? (
        <ThreadSkeleton />
      ) : thread.isError ? (
        <ErrorRetry message={t('messagesNotLoaded')} onRetry={thread.refetch} />
      ) : messages.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('noMessage')}</p>
      ) : (
        <>
          <OlderMessages thread={thread} logRef={ref} />
          {days.map(([day, dayMessages]) => (
            <section key={day}>
              <h2 className="my-4 text-center text-xs font-medium text-muted-foreground">
                {longDay(day)}
              </h2>
              <ul className="space-y-3">
                {dayMessages.map((message) => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    author={message.senderId === userId ? null : otherName}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

function byDay(messages: Message[], clock: SchoolClock): [day: string, TimedMessage[]][] {
  const days = new Map<string, TimedMessage[]>();
  for (const message of messages) {
    const [day = '', time = ''] = clock.toField(message.createdAt).split('T');
    days.set(day, [...(days.get(day) ?? []), { ...message, time }]);
  }
  return [...days];
}

/** Shows the latest message, and leaves in place what is on screen when older ones come above. */
function useReadingPosition(messages: Message[]): {
  ref: RefObject<HTMLDivElement>;
  onScroll: () => void;
} {
  const ref = useRef<HTMLDivElement>(null);
  const distanceToEnd = useRef(0);
  const isAtEnd = useRef(true);
  const firstId = messages[0]?.id;
  const lastId = messages.at(-1)?.id;

  useLayoutEffect(() => {
    const log = ref.current;
    if (log) log.scrollTop = log.scrollHeight - distanceToEnd.current;
  }, [firstId]);
  useLayoutEffect(() => {
    const log = ref.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [lastId]);
  // A banner above, a refusal above the field, a phone that is turned: there is less room.
  useEffect(() => {
    const log = ref.current;
    if (!log || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (isAtEnd.current) log.scrollTop = log.scrollHeight;
    });
    observer.observe(log);
    return () => observer.disconnect();
  }, []);

  return {
    ref,
    onScroll: () => {
      const log = ref.current;
      if (!log) return;
      distanceToEnd.current = log.scrollHeight - log.scrollTop;
      isAtEnd.current = distanceToEnd.current - log.clientHeight <= END_PX;
    },
  };
}

function OlderMessages({
  thread,
  logRef,
}: {
  thread: Thread;
  logRef: RefObject<HTMLDivElement>;
}): JSX.Element | null {
  const t = useTranslations('conversations');
  const tCommon = useTranslations('common');
  const { hasOlder, isLoadingOlder, isOlderMissing, loadOlder } = thread;
  if (!hasOlder) return null;
  return (
    <div className="flex flex-col items-center gap-2">
      {isOlderMissing && !isLoadingOlder && (
        <p role="alert" className="text-sm text-destructive">
          {t('olderNotLoaded')}
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        // The button goes away with the last of them: the focus stays in the messages.
        onClick={() => void loadOlder().then(() => logRef.current?.focus({ preventScroll: true }))}
        disabled={isLoadingOlder}
      >
        {isLoadingOlder ? tCommon('loading') : t('older')}
      </Button>
    </div>
  );
}

/** `author` is null for the messages of the person reading. */
function MessageBubble({
  message,
  author,
}: {
  message: TimedMessage;
  author: string | null;
}): JSX.Element {
  const t = useTranslations('conversations');
  const tCommon = useTranslations('common');
  const isMine = author === null;
  return (
    <li className={cn('flex', isMine ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[75%] rounded-2xl px-4 py-2 text-sm shadow-sm',
          isMine ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground',
        )}
      >
        <span className="sr-only">{tCommon('label', { label: author ?? t('you') })} </span>
        <p dir="auto" className="whitespace-pre-wrap break-words [unicode-bidi:plaintext]">
          {message.body}
        </p>
        <p className={cn('mt-1 text-xs', !isMine && 'text-muted-foreground')}>{message.time}</p>
      </div>
    </li>
  );
}

function ThreadSkeleton(): JSX.Element {
  const t = useTranslations('conversations');
  return (
    <div className="space-y-3" role="status" aria-label={t('loadingMessages')}>
      <Skeleton className="h-12 w-2/3 rounded-2xl" />
      <Skeleton className="ms-auto h-12 w-1/2 rounded-2xl" />
      <Skeleton className="h-12 w-3/5 rounded-2xl" />
    </div>
  );
}
