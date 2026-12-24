'use client';

import { HR_KEY, listContracts, listLeaves, type EmploymentContract } from '@/lib/api/hr';
import type { Page } from '@/lib/api/page';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useResource } from '@/lib/hooks/use-resource';
import { formatDay } from '@/lib/ui/format-day';

import { standingOf } from './contract-text';
import { CONTRACT_TYPE_LABELS } from './labels';
import { whenOff } from './leave-text';

const WHOLE_FILE = { page: 1, pageSize: 100 };

const ALWAYS_TRUE =
  'Ses contrats en cours s’arrêtent aujourd’hui et ses demandes de congé en attente sont retirées.';

/** What closing somebody's account does to their staff file, to say before it is done. */
export function useWhatStops(userId: string): string {
  const today = useSchoolClock().today();
  const contracts = useResource([...HR_KEY, 'contracts', 'open', userId], (token) =>
    listContracts(token, { ...WHOLE_FILE, userId, status: 'ACTIVE' }),
  );
  const requests = useResource([...HR_KEY, 'leaves', 'open', userId], (token) =>
    listLeaves(token, { ...WHOLE_FILE, userId, status: 'PENDING' }),
  );
  if (!contracts.data || !requests.data) return ALWAYS_TRUE;

  return [
    ...contracts.data.items.map((contract) => contractText(contract, today)),
    requestsText(requests.data),
  ]
    .filter(Boolean)
    .join(' ');
}

function contractText(contract: EmploymentContract, today: string): string {
  const about = `Son contrat ${CONTRACT_TYPE_LABELS[contract.type]}`;
  const start = formatDay(contract.startDate);
  return {
    COMING: `${about} prévu le ${start} est supprimé.`,
    RUNNING: `${about} commencé le ${start} s’arrête aujourd’hui.`,
    // Its term has come already: it keeps its end.
    OVER: '',
  }[standingOf(contract, today)];
}

function requestsText({ items, total }: Page<Parameters<typeof whenOff>[0]>): string {
  if (total === 0) return '';
  if (total > 1) return `Ses ${total} demandes de congé en attente sont retirées.`;
  return `Sa demande de congé ${whenOff(items[0])} est retirée.`;
}
