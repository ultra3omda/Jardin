'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { NotificationRow } from '@/components/notifications/notification-row';
import {
  useMarkAsRead,
  useNotifications,
  useOpenNotification,
} from '@/components/notifications/use-notifications';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import type { AppNotification } from '@/lib/api/notifications';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';
import { cn } from '@/lib/utils';

import { useNotificationDays } from './notification-days';

const PAGE_SIZE = 20;
/** The most the API gives in one answer. */
const MAX_LISTED = 100;
const SKELETON_LINES = [0, 1, 2, 3, 4];
/** A list on the paper: a hairline around it, another between two of its lines. */
const LIST_CLASS =
  'divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-card';

/** Everything the school told the person signed in, and what they have not read yet. */
export function NotificationsClient() {
  const t = useTranslations('notifications');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const { data, isError, isFetching, refetch } = useNotifications({ limit, unreadOnly });
  const { markAllRead } = useMarkAsRead();
  const unread = data?.unreadCount ?? 0;

  function show(onlyUnread: boolean) {
    setUnreadOnly(onlyUnread);
    setLimit(PAGE_SIZE);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={
          unread > 0 && (
            <Button type="button" variant="outline" onClick={markAllRead}>
              {t('markAllRead')}
            </Button>
          )
        }
      />
      <div
        role="group"
        aria-label={t('show')}
        className="flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg bg-sunken p-1"
      >
        <FilterButton isOn={!unreadOnly} onClick={() => show(false)}>
          {t('all')}
        </FilterButton>
        <FilterButton isOn={unreadOnly} onClick={() => show(true)}>
          {unread > 0 ? t('unreadNumber', { number: unread }) : t('unread')}
        </FilterButton>
      </div>

      {isError && !data ? (
        <ErrorRetry message={t('notLoaded')} onRetry={() => void refetch()} />
      ) : null}
      {!isError && !data ? <LoadingRows /> : null}
      {data?.items.length === 0 ? (
        <EmptyState
          illustration="tout-est-lu"
          title={t('upToDate')}
          description={t(unreadOnly ? 'allRead' : 'none')}
        />
      ) : null}
      {data && data.items.length > 0 ? <ByDay notifications={data.items} /> : null}

      {data && data.items.length < Math.min(data.total, MAX_LISTED) ? (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            disabled={isFetching}
            onClick={() => setLimit(Math.min(limit + PAGE_SIZE, MAX_LISTED))}
          >
            {t('older')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** The notifications under the day they came, the latest day first. */
function ByDay({ notifications }: { notifications: AppNotification[] }) {
  const open = useOpenNotification();
  const days = useNotificationDays(notifications);
  return (
    <div className="space-y-6">
      {days.map(({ day, title, items }) => (
        <section key={day} aria-labelledby={`day-${day}`} className="space-y-2">
          <h2
            id={`day-${day}`}
            className="text-sm font-semibold text-muted-foreground first-letter:capitalize"
          >
            {title}
          </h2>
          <ul className={LIST_CLASS}>
            {items.map((notification) => (
              <li key={notification.id}>
                <NotificationRow notification={notification} onOpen={() => open(notification)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

interface FilterButtonProps {
  isOn: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

/** As a tab is drawn: the one that is on lies on the sunken track like a card. */
function FilterButton({ isOn, onClick, children }: FilterButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isOn}
      className={cn(
        'min-h-11 rounded-md px-3 text-sm font-medium tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        isOn
          ? 'bg-card text-foreground shadow-raised'
          : 'text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

/** Lines to the shape of those that come; none for an answer that comes at once. */
function LoadingRows() {
  const t = useTranslations('notifications');
  const isShown = useDelayedFlag(true);
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{t('loading')}</span>
      {isShown && (
        <div className={LIST_CLASS}>
          {SKELETON_LINES.map((line) => (
            <div key={line} className="flex items-start gap-3 px-4 py-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
              <div className="flex-1 space-y-2 py-1">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
