'use client';

import { deadlineOf } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { AndOthers, Panel } from '@/components/dashboard/panel';
import { StatusMark } from '@/components/ui/status-chip';
import { HR_KEY, listContracts } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useResource } from '@/lib/hooks/use-resource';

import { useDeadlineText } from './contract-text';

const ALL_OF_THEM = { page: 1, pageSize: 100, dueSoon: 'true' } as const;
/** No more than can be read at a glance: the list below says it of each contract. */
const MAX_LINES = 5;

/** The trial periods and the terms that end soon, the first to come first; nothing without any. */
export function ContractsDue() {
  const t = useTranslations('hr.contracts');
  const deadlineText = useDeadlineText();
  const today = useSchoolClock().today();
  const due = useResource([...HR_KEY, 'contracts', 'due'], (token) =>
    listContracts(token, ALL_OF_THEM),
  );
  const soonest = (due.data?.items ?? [])
    .flatMap((contract) => {
      const day = deadlineOf(contract, today)?.day;
      return day ? [{ contract, day }] : [];
    })
    .sort((one, other) => one.day.localeCompare(other.day));
  if (soonest.length === 0) return null;

  const shown = soonest.slice(0, MAX_LINES);
  return (
    <Panel title={t('dueTitle')}>
      <ul className="divide-y divide-hairline">
        {shown.map(({ contract }) => (
          <li key={contract.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
            <StatusMark role="caution" />
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold text-foreground">{contract.employeeName}</p>
              <p className="text-sm tabular-nums text-muted-foreground">{deadlineText(contract)}</p>
            </div>
          </li>
        ))}
      </ul>
      <AndOthers
        shown={shown.length}
        total={soonest.length}
        say={(count) => t('dueOthers', { count })}
      />
    </Panel>
  );
}
