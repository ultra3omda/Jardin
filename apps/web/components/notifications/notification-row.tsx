import {
  Bell,
  BookOpenText,
  CalendarClock,
  GraduationCap,
  Megaphone,
  MessageSquare,
  NotebookPen,
  Receipt,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import type { AppNotification } from '@/lib/api/notifications';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

/** What a notification is about is a category: an icon tells it, no colour does. */
const TYPE_ICONS: Record<string, LucideIcon> = {
  MESSAGE: MessageSquare,
  GRADE: GraduationCap,
  ATTENDANCE: UserCheck,
  INVOICE: Receipt,
  PAYMENT_REMINDER: Receipt,
  ANNOUNCEMENT: Megaphone,
  OBSERVATION: NotebookPen,
  ACTIVITY_REPORT: BookOpenText,
  APPOINTMENT: CalendarClock,
};

interface Props {
  notification: AppNotification;
  onOpen: () => void;
  /**
   * For the panel of the bell: smaller, the first two lines of the message only, and how long
   * ago it came. The page, which lists them under their day, gives the hour.
   */
  compact?: boolean;
}

/** Leads to what the notification is about; one without a page of its own can still be read. */
export function NotificationRow({ notification, onOpen, compact = false }: Props) {
  const t = useTranslations('notifications');
  const { ago, time } = useFormats();
  const { type, title, body, readAt, createdAt, destination } = notification;
  const Icon = TYPE_ICONS[type] ?? Bell;
  const className =
    'flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'flex shrink-0 items-center justify-center rounded-md bg-sunken text-muted-foreground',
          compact ? 'h-8 w-8' : 'h-10 w-10',
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1 break-words text-sm leading-5">
        {!readAt && <span className="sr-only">{t('isUnread')} </span>}
        <span
          className={cn(
            'block text-foreground',
            compact ? 'text-sm' : 'text-base leading-6',
            readAt ? 'font-medium' : 'font-semibold',
          )}
        >
          {title}
        </span>{' '}
        <span className={cn('text-muted-foreground', compact ? 'line-clamp-2' : 'block')}>
          {body}
        </span>{' '}
        <span className="mt-1 block tabular-nums text-muted-foreground">
          {compact ? ago(createdAt) : time(createdAt)}
        </span>
      </span>
      {/* In the colour that acts, which a school may replace: to read is not an error. */}
      {!readAt && (
        <span aria-hidden="true" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
      )}
    </>
  );

  return destination ? (
    <Link href={destination.web} onClick={onOpen} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onOpen} className={className}>
      {content}
    </button>
  );
}
