import { nextSalary, salaryOn } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import type { EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';

type Days = Pick<EmploymentContract, 'startDate' | 'endDate'>;

/** « à partir du 01/09/2026 », or « du 01/09/2026 au 30/11/2026 » when the contract has an end. */
export function useContractDays(): (contract: Days) => string {
  const t = useTranslations('hr.days');
  const { day } = useFormats();
  return ({ startDate, endDate }) =>
    endDate
      ? t('between', { first: day(startDate), last: day(endDate) })
      : t('since', { day: day(startDate) });
}

/** What a contract pays today, with the change that is planned or else the day of the last one. */
export function useSalaryTexts(): (contract: EmploymentContract) => {
  salary: string;
  note: string | null;
} {
  const t = useTranslations('hr.contracts');
  const { day, money } = useFormats();
  const today = useSchoolClock().today();
  return (contract) => {
    const amount = (value: string) => money(value, contract.currency);
    const { baseSalary, since } = salaryOn(contract, today);
    const next = nextSalary(contract, today);
    const note = next
      ? t('salaryFrom', { salary: amount(next.baseSalary), day: day(next.effectiveOn) })
      : since && t('salarySince', { day: day(since) });
    return { salary: amount(baseSalary), note };
  };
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
