import type { InvoicedInstalments, NamedPupil, Reminders } from '@/lib/api/fees';
import i18n from '@/lib/i18n';

/** What became of what was asked: what was done, then what was not and why. */
export interface News {
  isDone: boolean;
  lines: string[];
  /** The pupils that the direction has to see to, one by one, and why. */
  toSeeTo: { text: string; pupils: NamedPupil[] }[];
}

export function newsOfInvoices({ invoices, skipped }: InvoicedInstalments): News {
  const isDone = invoices > 0;
  return {
    isDone,
    lines: [
      isDone ? i18n.t('unpaid.invoiced', { count: invoices }) : i18n.t('unpaid.notInvoiced'),
      ...(skipped > 0 ? [i18n.t('unpaid.alreadyInvoiced', { count: skipped })] : []),
    ],
    toSeeTo: [],
  };
}

const LEFT_OUT = ['recentlyReminded', 'notDue', 'left'] as const;
const TO_SEE_TO = ['withoutParent', 'outOfReach'] as const;

/** The messages are on their way: nothing says yet that they arrived. */
export function newsOfReminders({ sent, withoutPhone, skipped, ...named }: Reminders): News {
  const isDone = sent > 0;
  return {
    isDone,
    lines: [
      isDone ? i18n.t('unpaid.reminding', { count: sent }) : i18n.t('unpaid.notReminded'),
      ...(withoutPhone > 0 ? [i18n.t('unpaid.withoutPhone', { count: withoutPhone })] : []),
      ...LEFT_OUT.filter((why) => skipped[why] > 0).map((why) =>
        i18n.t(`unpaid.skipped.${why}`, { count: skipped[why] }),
      ),
    ],
    toSeeTo: TO_SEE_TO.filter((why) => named[why].length > 0).map((why) => ({
      text: i18n.t(`unpaid.${why}`, { count: named[why].length }),
      pupils: named[why],
    })),
  };
}
