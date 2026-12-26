'use client';

import { useTranslations } from 'next-intl';

import { WrittenText } from '@/components/ui/written-text';
import type { Closure, OpenTill } from '@/lib/api/cash-register';
import { useFormats } from '@/lib/i18n/use-formats';

/** Who opened a till, who closed it, and what they wrote. */
export function TillHistory({ till }: { till: OpenTill | Closure }) {
  const t = useTranslations('caisse');
  const { moment } = useFormats();
  const { openedAt, openedByName, notes } = till;
  const { closedAt = null, closedByName = null } = 'closedAt' in till ? till : {};

  return (
    <div className="space-y-1 text-sm text-muted-foreground">
      <p>
        {openedByName
          ? t('openedBy', { moment: moment(openedAt), name: openedByName })
          : t('openedOn', { moment: moment(openedAt) })}
      </p>
      {closedAt && (
        <p>
          {closedByName
            ? t('closedBy', { moment: moment(closedAt), name: closedByName })
            : t('closedOn', { moment: moment(closedAt) })}
        </p>
      )}
      {notes && <WrittenText className="max-w-prose text-foreground">{notes}</WrittenText>}
    </div>
  );
}
