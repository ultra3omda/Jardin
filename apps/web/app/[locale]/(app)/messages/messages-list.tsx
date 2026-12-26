'use client';

import { useTranslations } from 'next-intl';

import { ListPagination } from '@/components/crud/list-pagination';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import type { Conversation } from '@/lib/api/messaging';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { PagedList } from '@/lib/hooks/use-paged-list';
import { fullName, otherParticipant, previewOf } from '@/lib/messaging/conversation';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';
import { cn } from '@/lib/utils';

import { useLastTime } from './last-time';

/** A list on the paper: a hairline around it, another between two of its lines. */
const LIST_CLASS =
  'divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-card';
/** A line is 64 pixels high at least: the height a parent reads and presses without aiming. */
const LINE_CLASS = 'flex min-h-16 items-center gap-3 px-4 py-2.5';
const SKELETON_LINES = [0, 1, 2, 3];

/** Shown once the wait is worth saying: a quick answer shows none. */
function ConversationSkeleton(): JSX.Element {
  const t = useTranslations('conversations');
  const isShown = useDelayedFlag(true);
  return (
    <div role="status" aria-label={t('loading')} aria-busy="true">
      {isShown && (
        <div className={LIST_CLASS}>
          {SKELETON_LINES.map((line) => (
            <div key={line} className={LINE_CLASS}>
              <Skeleton className="h-10 w-10 flex-none rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface Props {
  list: PagedList<Conversation>;
  /** The conversation being read beside the list, if any. */
  openId?: string;
  /** Starts a conversation. */
  onWrite: () => void;
}

/** The conversations, the latest exchange first. */
export function MessagesList({ list, openId, onWrite }: Props): JSX.Element {
  const t = useTranslations('conversations');

  if (list.isLoading) return <ConversationSkeleton />;
  if (list.isError) return <ErrorRetry message={t('notLoaded')} onRetry={list.refetch} />;
  if (list.total === 0) {
    return (
      <EmptyState
        illustration="aucun-message"
        title={t('none')}
        description={t('noneText')}
        action={{ label: t('writeToSomebody'), onClick: onWrite }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <ul aria-busy={list.isStale} className={LIST_CLASS}>
        {list.items.map((conversation) => (
          <li key={conversation.id}>
            <ConversationLink conversation={conversation} isOpen={conversation.id === openId} />
          </li>
        ))}
      </ul>
      <ListPagination {...list} counted={t('count', { count: list.total })} />
    </div>
  );
}

interface LinkProps {
  conversation: Conversation;
  isOpen: boolean;
}

function ConversationLink({ conversation, isOpen }: LinkProps): JSX.Element {
  const t = useTranslations('conversations');
  const tCommon = useTranslations('common');
  const lastTime = useLastTime();
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const other = otherParticipant(conversation, userId);
  const { id, lastMessage, unreadCount, updatedAt } = conversation;
  const isUnread = unreadCount > 0;
  const when = lastMessage?.createdAt ?? updatedAt;

  return (
    <Link
      href={`/messages/${id}`}
      aria-current={isOpen ? 'page' : undefined}
      className={cn(
        LINE_CLASS,
        'hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        isOpen && 'bg-accent',
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
      >
        {(other?.firstName[0] ?? '?').toUpperCase()}
        {(other?.lastName[0] ?? '').toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-x-3">
          <span
            className={cn(
              'min-w-0 truncate text-base text-foreground',
              isUnread ? 'font-semibold' : 'font-medium',
            )}
          >
            {other ? fullName(other) : t('untitled')}
          </span>{' '}
          <time
            dir="auto"
            dateTime={when}
            className="flex-none text-sm tabular-nums text-muted-foreground"
          >
            {lastTime(when)}
          </time>
        </span>{' '}
        {other?.active === false && (
          <span className="block text-sm text-muted-foreground">{t('hasLeft')}</span>
        )}
        <span className="flex items-center gap-1 text-sm text-muted-foreground">
          {lastMessage?.senderId === userId && (
            <span className="flex-none">{tCommon('label', { label: t('you') })}</span>
          )}{' '}
          <span dir="auto" className="min-w-0 flex-1 truncate">
            {lastMessage ? previewOf(lastMessage) : t('notStarted')}
          </span>
          {isUnread && <Unread count={unreadCount} />}
        </span>
      </span>
    </Link>
  );
}

/** In the colour that acts, which a school may replace: a message to read is not an error. */
function Unread({ count }: { count: number }): JSX.Element {
  const t = useTranslations('conversations');
  return (
    <>
      <span
        aria-hidden="true"
        className="ms-2 flex h-5 min-w-5 flex-none items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground"
      >
        {count}
      </span>
      <span className="sr-only">{t('unread', { count })}</span>
    </>
  );
}
