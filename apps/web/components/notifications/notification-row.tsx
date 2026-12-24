import { Link } from '@/i18n/routing';
import type { AppNotification } from '@/lib/api/notifications';
import { relativeTime } from '@/lib/ui/relative-time';
import { cn } from '@/lib/utils';

const OTHER_COLOR = '#94a3b8';
const TYPE_COLORS: Record<string, string> = {
  MESSAGE: '#60a5fa',
  GRADE: '#34d399',
  ATTENDANCE: '#fbb13c',
  INVOICE: '#f87171',
  PAYMENT_REMINDER: '#f87171',
  ANNOUNCEMENT: '#a78bfa',
  OBSERVATION: '#2dd4bf',
  ACTIVITY_REPORT: '#2dd4bf',
  APPOINTMENT: '#f2683f',
};

interface Props {
  notification: AppNotification;
  onOpen: () => void;
  /** For the panel of the bell: smaller, and the first two lines of the message only. */
  compact?: boolean;
}

/** Leads to what the notification is about; one without a page of its own can still be read. */
export function NotificationRow({ notification, onOpen, compact = false }: Props) {
  const { type, title, body, readAt, createdAt, destination } = notification;
  const className = cn(
    'flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-paper-50',
    !readAt && 'bg-ambre-50/60',
  );
  const content = (
    <>
      <span
        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: TYPE_COLORS[type] ?? OTHER_COLOR }}
        aria-hidden="true"
      />
      <span
        className={cn(
          'min-w-0 flex-1 break-words leading-snug',
          compact ? 'text-[13px]' : 'text-sm',
        )}
      >
        {!readAt && <span className="sr-only">Non lue. </span>}
        <span className={cn('block text-ink-900', readAt ? 'font-medium' : 'font-semibold')}>
          {title}
        </span>{' '}
        <span className={cn('mt-0.5 text-ink-500', compact ? 'line-clamp-2' : 'block')}>
          {body}
        </span>{' '}
        <span className="mt-1 block text-xs text-ink-500">{relativeTime(createdAt)}</span>
      </span>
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
