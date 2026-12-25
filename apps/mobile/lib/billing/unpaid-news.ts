import type { InvoicedInstalments, Reminders, UnreachedPupil } from '@/lib/api/fees';
import i18n from '@/lib/i18n';

/** What became of what was asked: what was done, then what was not and why. */
export interface News {
  isDone: boolean;
  lines: string[];
  /** The last line speaks of them: nothing gets to their parents. */
  unreached: UnreachedPupil[];
}

export function newsOfInvoices({ invoices, skipped }: InvoicedInstalments): News {
  const isDone = invoices > 0;
  return {
    isDone,
    lines: [
      isDone ? i18n.t('unpaid.invoiced', { count: invoices }) : i18n.t('unpaid.notInvoiced'),
      ...(skipped > 0 ? [i18n.t('unpaid.alreadyInvoiced', { count: skipped })] : []),
    ],
    unreached: [],
  };
}

const LEFT_OUT = ['recentlyReminded', 'withoutParent', 'notDue', 'left'] as const;

/** The messages are on their way: nothing says yet that they arrived. */
export function newsOfReminders({ sent, withoutPhone, outOfReach, skipped }: Reminders): News {
  const isDone = sent > 0;
  return {
    isDone,
    lines: [
      isDone ? i18n.t('unpaid.reminding', { count: sent }) : i18n.t('unpaid.notReminded'),
      ...(withoutPhone > 0 ? [i18n.t('unpaid.withoutPhone', { count: withoutPhone })] : []),
      ...LEFT_OUT.filter((why) => skipped[why] > 0).map((why) =>
        i18n.t(`unpaid.skipped.${why}`, { count: skipped[why] }),
      ),
      ...(outOfReach.length > 0 ? [i18n.t('unpaid.outOfReach', { count: outOfReach.length })] : []),
    ],
    unreached: outOfReach,
  };
}
