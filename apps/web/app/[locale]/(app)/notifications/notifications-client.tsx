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
import { ErrorRetry } from '@/components/ui/error-retry';
import { Illustration } from '@/components/ui/illustration';
import { PageHeader } from '@/components/ui/page-header';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;
/** Width of the picture of an empty list, in pixels. */
const NOTHING_PICTURE_WIDTH = 140;
/** The most the API gives in one answer. */
const MAX_LISTED = 100;

/** Everything the school told the person signed in, and what they have not read yet. */
export function NotificationsClient() {
  const t = useTranslations('notifications');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const { data, isError, isFetching, refetch } = useNotifications({ limit, unreadOnly });
  const { markAllRead } = useMarkAsRead();
  const open = useOpenNotification();
  const unread = data?.unreadCount ?? 0;

  function show(onlyUnread: boolean) {
    setUnreadOnly(onlyUnread);
    setLimit(PAGE_SIZE);
  }

  return (
    <div className="space-y-4">
      <PageHeader title={t('title')} description={t('intro')} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={t('show')}
          className="inline-flex rounded-md border p-0.5 text-sm"
        >
          <FilterButton isOn={!unreadOnly} onClick={() => show(false)}>
            {t('all')}
          </FilterButton>
          <FilterButton isOn={unreadOnly} onClick={() => show(true)}>
            {unread > 0 ? t('unreadNumber', { number: unread }) : t('unread')}
          </FilterButton>
        </div>
        {unread > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={markAllRead}>
            {t('markAllRead')}
          </Button>
        )}
      </div>

      {isError && !data ? (
        <ErrorRetry message={t('notLoaded')} onRetry={() => void refetch()} />
      ) : null}
      {!isError && !data ? <LoadingRows /> : null}
      {data?.items.length === 0 ? <NothingToRead unreadOnly={unreadOnly} /> : null}
      {data && data.items.length > 0 ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border bg-card">
          {data.items.map((notification) => (
            <li key={notification.id}>
              <NotificationRow notification={notification} onOpen={() => open(notification)} />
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
            {t('older')}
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
  const t = useTranslations('notifications');
  return (
    <div className="flex flex-col items-center rounded-xl border bg-card px-4 py-16 text-center">
      <Illustration name="tout-est-lu" width={NOTHING_PICTURE_WIDTH} className="mb-3" />
      <p className="text-sm font-medium">{t(unreadOnly ? 'allRead' : 'none')}</p>
    </div>
  );
}

function LoadingRows() {
  const t = useTranslations('notifications');
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">{t('loading')}</span>
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="h-16 animate-pulse rounded-lg bg-muted" aria-hidden="true" />
      ))}
    </div>
  );
}
