'use client';

import { standingOfContract } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { HR_KEY, listContracts, listLeaves, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';

import { CONTRACT_TYPES, nameOf } from './labels';
import { useDaysOff } from './leave-text';

const WHOLE_FILE = { page: 1, pageSize: 100 };

/** What closing somebody's account does to their staff file, to say before it is done. */
export function useWhatStops(userId: string): string[] {
  const t = useTranslations('hr');
  const { day } = useFormats();
  const daysOff = useDaysOff();
  const today = useSchoolClock().today();
  const contracts = useResource([...HR_KEY, 'contracts', 'open', userId], (token) =>
    listContracts(token, { ...WHOLE_FILE, userId, status: 'ACTIVE' }),
  );
  const requests = useResource([...HR_KEY, 'leaves', 'open', userId], (token) =>
    listLeaves(token, { ...WHOLE_FILE, userId, status: 'PENDING' }),
  );
  if (!contracts.data || !requests.data) return [t('staff.closing.ending')];

  const contractText = (contract: EmploymentContract): string[] => {
    const standing = standingOfContract(contract, today);
    // Its term has come already: it keeps its end.
    if (standing === 'OVER') return [];
    const about = {
      type: nameOf(CONTRACT_TYPES, contract.type, t),
      day: day(contract.startDate),
    };
    return [t(standing === 'COMING' ? 'staff.closing.coming' : 'staff.closing.running', about)];
  };
  const { items, total } = requests.data;
  const requestText =
    total === 1
      ? t('staff.closing.request', { days: daysOff(items[0]) })
      : t('staff.closing.requests', { count: total });

  return [...contracts.data.items.flatMap(contractText), ...(total === 0 ? [] : [requestText])];
}
