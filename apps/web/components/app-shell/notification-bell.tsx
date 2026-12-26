'use client';

import { Bell, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';

import { NotificationRow } from '@/components/notifications/notification-row';
import {
  useMarkAsRead,
  useNotifications,
  useOpenNotification,
  useUnreadNotifications,
} from '@/components/notifications/use-notifications';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';

const LATEST = 10;
const MAX_IN_BADGE = 9;

/** The bell of the top bar, and the panel of the latest notifications under it. */
export function NotificationBell() {
  const t = useTranslations('notifications');
  const unread = useUnreadNotifications();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const closeFromOutside = ({ target }: Event) => {
      if (!wrapperRef.current?.contains(target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeFromOutside);
    // The next stop of Tab may be outside; a press on something without focus is seen above.
    document.addEventListener('focusin', closeFromOutside);
    return () => {
      document.removeEventListener('pointerdown', closeFromOutside);
      document.removeEventListener('focusin', closeFromOutside);
    };
  }, [open]);

  return (
    <div
      ref={wrapperRef}
      // On a phone, the panel takes the width of the top bar, which is the positioned element.
      className="sm:relative"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        close();
        bellRef.current?.focus();
      }}
    >
      <Button
        ref={bellRef}
        type="button"
        variant="ghost"
        size="icon"
        aria-label={unread > 0 ? t('withUnread', { count: unread }) : t('title')}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((isOpen) => !isOpen)}
        className="relative text-foreground ring-offset-page hover:bg-sunken"
      >
        <Bell className="h-6 w-6" aria-hidden="true" />
        {/* What is not read yet is no failure: the counter has the colour of the action. */}
        {unread > 0 && (
          <span className="absolute end-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground ring-2 ring-page">
            {unread > MAX_IN_BADGE ? `${MAX_IN_BADGE}+` : unread}
          </span>
        )}
      </Button>
      {open && <NotificationsPanel id={panelId} hasUnread={unread > 0} onClose={close} />}
    </div>
  );
}

interface PanelProps {
  id: string;
  hasUnread: boolean;
  onClose: () => void;
}

function NotificationsPanel({ id, hasUnread, onClose }: PanelProps) {
  const t = useTranslations('notifications');
  const { markAllRead } = useMarkAsRead();
  return (
    <section
      id={id}
      aria-label={t('title')}
      className="absolute inset-x-4 top-full z-50 overflow-hidden rounded-2xl border border-hairline bg-card text-foreground shadow-floating duration-reveal ease-enter motion-safe:animate-in motion-safe:fade-in sm:inset-x-auto sm:end-0 sm:top-12 sm:w-96"
    >
      <div className="flex items-center justify-between gap-2 border-b border-hairline ps-4">
        <span className="text-base font-semibold">{t('title')}</span>
        <div className="flex items-center">
          {hasUnread && (
            <button
              type="button"
              onClick={markAllRead}
              className="min-h-11 rounded-md px-2 text-sm font-medium text-primary hover:underline"
            >
              {t('markAllRead')}
            </button>
          )}
          <button
            type="button"
            aria-label={t('close')}
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="max-h-[min(360px,60vh)] overflow-y-auto">
        <LatestNotifications onLeave={onClose} />
      </div>
      <div className="border-t border-hairline text-center">
        <Link
          href="/notifications"
          className="block px-4 py-3 text-sm font-medium text-primary hover:underline"
          onClick={onClose}
        >
          {t('seeAll')}
        </Link>
      </div>
    </section>
  );
}

/** `onLeave`: the chosen one opens a page, which the panel must not cover. */
function LatestNotifications({ onLeave }: { onLeave: () => void }) {
  const t = useTranslations('notifications');
  const { data, isError, refetch } = useNotifications({ limit: LATEST });
  const open = useOpenNotification();

  if (isError && !data) {
    return (
      <div className="p-3">
        <ErrorRetry message={t('notLoaded')} onRetry={() => void refetch()} />
      </div>
    );
  }
  if (!data) return <LoadingRows />;
  if (data.items.length === 0) {
    return (
      <div className="flex flex-col items-center px-4 py-10 text-center">
        <Bell className="mb-2 h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">{t('none')}</p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-hairline">
      {data.items.map((notification) => (
        <li key={notification.id}>
          <NotificationRow
            compact
            notification={notification}
            onOpen={() => {
              open(notification);
              if (notification.destination) onLeave();
            }}
          />
        </li>
      ))}
    </ul>
  );
}

function LoadingRows() {
  const t = useTranslations('notifications');
  return (
    <div role="status" className="space-y-3 p-4">
      <span className="sr-only">{t('loading')}</span>
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="space-y-1.5">
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}
