'use client';

import { MessageSquare } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ListPagination } from '@/components/crud/list-pagination';
import { Link } from '@/i18n/routing';
import { CONVERSATIONS_KEY, listConversations, type Conversation } from '@/lib/api/messaging';
import { useSchoolClock } from '@/lib/api/school-clock';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import {
  formatConversationPreview,
  fullName,
  otherParticipant,
} from '@/lib/messaging/conversation';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';

function ConversationSkeleton() {
  return (
    <div
      className="divide-y divide-border overflow-hidden rounded-lg border bg-card"
      role="status"
      aria-label="Chargement des conversations"
      aria-busy="true"
    >
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-4">
          <Skeleton className="h-10 w-10 flex-none rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** The conversations, the latest exchange first. `onWrite` starts one. */
export function MessagesList({ onWrite }: { onWrite: () => void }): JSX.Element {
  const t = useTranslations('conversations');
  const list = usePagedList(CONVERSATIONS_KEY, listConversations);

  if (list.isLoading) return <ConversationSkeleton />;
  if (list.isError) {
    return <ErrorRetry message="Impossible de charger les conversations." onRetry={list.refetch} />;
  }
  if (list.total === 0) {
    return (
      <EmptyState
        icon={<MessageSquare className="h-8 w-8" aria-hidden="true" />}
        title="Aucune conversation"
        description="Vos échanges apparaîtront ici."
        action={{ label: "Écrire à quelqu'un", onClick: onWrite }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <ul
        aria-busy={list.isStale}
        className="divide-y divide-border overflow-hidden rounded-lg border bg-card"
      >
        {list.items.map((conversation) => (
          <li key={conversation.id}>
            <ConversationLink conversation={conversation} />
          </li>
        ))}
      </ul>
      <ListPagination {...list} counted={t('count', { count: list.total })} />
    </div>
  );
}

function ConversationLink({ conversation }: { conversation: Conversation }): JSX.Element {
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const clock = useSchoolClock();
  const other = otherParticipant(conversation, userId);
  const { id, lastMessage, unreadCount, updatedAt } = conversation;

  return (
    <Link
      href={`/messages/${id}`}
      className="flex items-start gap-4 px-4 py-4 transition hover:bg-muted/40"
    >
      <div
        aria-hidden="true"
        className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary"
      >
        {(other?.firstName[0] ?? '?').toUpperCase()}
        {(other?.lastName[0] ?? '').toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="max-w-full truncate text-sm font-medium">
            {other ? fullName(other) : 'Conversation'}
          </p>{' '}
          <span dir="auto" className="flex-none text-xs text-muted-foreground">
            {clock.show(lastMessage?.createdAt ?? updatedAt)}
          </span>
        </div>{' '}
        {other?.active === false && (
          <p className="mt-1 text-xs font-medium text-ink-700">
            N&apos;est plus dans l&apos;établissement
          </p>
        )}
        <p className="mt-1 flex gap-1 text-sm text-muted-foreground">
          {lastMessage?.senderId === userId && <span className="flex-none">Vous :</span>}{' '}
          <span dir="auto" className="min-w-0 truncate">
            {formatConversationPreview(conversation)}
          </span>
        </p>
      </div>
      {unreadCount > 0 && (
        <>
          <span
            aria-hidden="true"
            className="ms-auto flex-none rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground"
          >
            {unreadCount}
          </span>
          <span className="sr-only">
            {unreadCount > 1 ? `${unreadCount} messages non lus` : '1 message non lu'}
          </span>
        </>
      )}
    </Link>
  );
}
