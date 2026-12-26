import type { StatusRole } from '@ecole-saas/shared';
import { forwardRef, type AriaRole, type HTMLAttributes, type ReactNode } from 'react';

import { StatusIcon } from '@/components/ui/status-icon';
import { cn } from '@/lib/utils';

/** What a message of the page may mean. Rest is for a child, not for a message. */
export type NoticeRole = Exclude<StatusRole, 'rest'>;

const LOOK: Record<NoticeRole, string> = {
  info: 'bg-info-soft text-info',
  positive: 'bg-positive-soft text-positive',
  caution: 'bg-caution-soft text-caution',
  negative: 'bg-negative-soft text-negative',
  neutral: 'bg-neutral-soft text-neutral',
};

export interface NoticeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'role' | 'title'> {
  /** What it means: something planned or simply said, unless told otherwise. */
  role?: NoticeRole;
  /** A few words in bold before the sentence. */
  title?: ReactNode;
  /** What to do about it: a button, a link. */
  action?: ReactNode;
  /**
   * How a screen reader hears it. By default what needs an action interrupts (`alert`) and the
   * rest waits for a pause (`status`); `false` for a sentence that was there with the page.
   */
  announce?: AriaRole | false;
  /** In place of the shape of the meaning. */
  icon?: ReactNode;
}

/**
 * A message of the page, in the colour of what it means, with a shape so that the colour never
 * speaks alone (design-system/klasso/MASTER.md § 7.1). It replaces the blue, amber and red boxes
 * written by hand.
 *
 *   <Notice title={t('demoSchool')}>{t('erasedEveryNight')}</Notice>
 *   <Notice role="negative" action={<Button variant="outline" onClick={retry}>…</Button>}>…</Notice>
 */
export const Notice = forwardRef<HTMLDivElement, NoticeProps>(function Notice(
  { role = 'info', title, action, announce, icon, className, children, ...props },
  ref,
) {
  const heard = announce ?? (role === 'negative' ? 'alert' : 'status');
  return (
    <div
      ref={ref}
      role={heard || undefined}
      className={cn(
        'flex flex-wrap items-start gap-3 rounded-md px-4 py-3 text-sm',
        LOOK[role],
        className,
      )}
      {...props}
    >
      {icon ?? <StatusIcon role={role} className="h-5 w-5 shrink-0" />}
      <div className="min-w-0 flex-1 basis-40 break-words">
        {title && <strong className="font-semibold">{title} </strong>}
        {children}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
});
