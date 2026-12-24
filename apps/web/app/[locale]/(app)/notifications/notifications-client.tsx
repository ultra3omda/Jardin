'use client';

import { Bell } from 'lucide-react';
import { useState } from 'react';

import { NotificationRow } from '@/components/notifications/notification-row';
import { useMarkAsRead, useNotifications } from '@/components/notifications/use-notifications';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;
/** The most the API gives in one answer. */
const MAX_LISTED = 100;

export function NotificationsClient() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const { data, isError, isFetching, refetch } = useNotifications({ limit, unreadOnly });
  const { markRead, markAllRead } = useMarkAsRead();
  const unread = data?.unreadCount ?? 0;

  function show(onlyUnread: boolean) {
    setUnreadOnly(onlyUnread);
    setLimit(PAGE_SIZE);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filtre"
          className="inline-flex rounded-md border p-0.5 text-sm"
        >
          <FilterButton isOn={!unreadOnly} onClick={() => show(false)}>
            Toutes
          </FilterButton>
          <FilterButton isOn={unreadOnly} onClick={() => show(true)}>
            Non lues{unread > 0 ? ` (${unread})` : ''}
          </FilterButton>
        </div>
        {unread > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={markAllRead}>
            Tout marquer comme lu
          </Button>
        )}
      </div>

      {isError && !data ? (
        <ErrorRetry
          message="Les notifications n'ont pas pu être chargées."
          onRetry={() => void refetch()}
        />
      ) : null}
      {!isError && !data ? <LoadingRows /> : null}
      {data?.items.length === 0 ? <NothingToRead unreadOnly={unreadOnly} /> : null}
      {data && data.items.length > 0 ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border bg-card">
          {data.items.map((notification) => (
            <li key={notification.id}>
              <NotificationRow
                notification={notification}
                onOpen={() => {
                  if (!notification.readAt) markRead(notification.id);
                }}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {data && data.items.length < Math.min(data.total, MAX_LISTED) ? (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            disabled={isFetching}
            onClick={() => setLimit(Math.min(limit + PAGE_SIZE, MAX_LISTED))}
          >
            Afficher les plus anciennes
          </Button>
        </div>
      ) : null}
    </div>
  );
}

interface FilterButtonProps {
  isOn: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function FilterButton({ isOn, onClick, children }: FilterButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isOn}
      className={cn(
        'rounded px-3 py-1.5 font-medium',
        isOn ? 'bg-navy-700 text-white' : 'text-muted-foreground hover:bg-muted',
      )}
    >
      {children}
    </button>
  );
}

function NothingToRead({ unreadOnly }: { unreadOnly: boolean }) {
  return (
    <div className="flex flex-col items-center rounded-xl border bg-card px-4 py-16 text-center">
      <Bell className="mb-2 h-8 w-8 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm font-medium">
        {unreadOnly ? 'Vous avez tout lu.' : 'Aucune notification pour le moment.'}
      </p>
    </div>
  );
}

function LoadingRows() {
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">Chargement des notifications</span>
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="h-16 animate-pulse rounded-lg bg-muted" aria-hidden="true" />
      ))}
    </div>
  );
}
