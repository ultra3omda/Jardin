import type { EmploymentContract } from '@/lib/api/hr';
import { formatDay } from '@/lib/ui/format-day';

/** `01/09/2026`, or `01/09/2026 → 30/11/2026` when the contract has an end. */
export function contractDays({
  startDate,
  endDate,
}: Pick<EmploymentContract, 'startDate' | 'endDate'>): string {
  return endDate ? `${formatDay(startDate)} → ${formatDay(endDate)}` : formatDay(startDate);
}

export type ContractStanding = 'COMING' | 'RUNNING' | 'OVER';

/** Where a contract stands today: once its term has come it is over, closed by somebody or not. */
export function standingOf(
  { status, startDate, endDate }: Pick<EmploymentContract, 'status' | 'startDate' | 'endDate'>,
  today: string,
): ContractStanding {
  if (status === 'ENDED' || (endDate && endDate.slice(0, 10) < today)) return 'OVER';
  return startDate.slice(0, 10) > today ? 'COMING' : 'RUNNING';
}
