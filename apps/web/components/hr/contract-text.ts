import type { EmploymentContract } from '@/lib/api/hr';
import { formatDay } from '@/lib/ui/format-day';

/** `01/09/2026`, or `01/09/2026 → 30/11/2026` when the contract has an end. */
export function contractDays({
  startDate,
  endDate,
}: Pick<EmploymentContract, 'startDate' | 'endDate'>): string {
  return endDate ? `${formatDay(startDate)} → ${formatDay(endDate)}` : formatDay(startDate);
}
