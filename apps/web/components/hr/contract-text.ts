import {
  deadlineOf,
  lastDayOfContract,
  missingTerms,
  nextSalary,
  salaryOn,
  standingOfContract,
} from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import type { EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';

import { END_REASONS, FIXED_TERM_REASONS, nameOf } from './labels';

type Days = Pick<EmploymentContract, 'startDate' | 'endDate' | 'endedOn'>;

/** « à partir du 01/09/2026 », or « du 01/09/2026 au 30/11/2026 » when the contract has an end. */
export function useContractDays(): (contract: Days) => string {
  const t = useTranslations('hr.days');
  const { day } = useFormats();
  return (contract) => {
    const last = lastDayOfContract(contract);
    return last
      ? t('between', { first: day(contract.startDate), last: day(last) })
      : t('since', { day: day(contract.startDate) });
  };
}

/** « 1 250,500 TND », or « 12,500 TND par heure » in a contract paid by the hour. */
export function useContractPay(): (
  contract: Pick<EmploymentContract, 'currency' | 'payBasis'>,
  value: string,
) => string {
  const t = useTranslations('hr.contracts');
  const { money } = useFormats();
  return ({ currency, payBasis }, value) => {
    const amount = money(value, currency);
    return payBasis === 'HOURLY' ? t('perHour', { amount }) : amount;
  };
}

/** What a contract pays today, with the change that is planned or else the day of the last one. */
export function useSalaryTexts(): (contract: EmploymentContract) => {
  salary: string;
  note: string | null;
} {
  const t = useTranslations('hr.contracts');
  const { day } = useFormats();
  const pay = useContractPay();
  const today = useSchoolClock().today();
  return (contract) => {
    const { baseSalary, since } = salaryOn(contract, today);
    const next = nextSalary(contract, today);
    const note = next
      ? t('salaryFrom', { salary: pay(contract, next.baseSalary), day: day(next.effectiveOn) })
      : since && t('salarySince', { day: day(since) });
    return { salary: pay(contract, baseSalary), note };
  };
}

/** The trial period or the term that ends within thirty days; `null` when nothing does. */
export function useDeadlineText(): (contract: EmploymentContract) => string | null {
  const t = useTranslations('hr.contracts');
  const { day } = useFormats();
  const today = useSchoolClock().today();
  return (contract) => {
    const deadline = deadlineOf(contract, today);
    if (!deadline) return null;
    return t(deadline.kind === 'TRIAL' ? 'trialUntil' : 'termSoon', { day: day(deadline.day) });
  };
}

/** What a contract says besides its days and its pay. */
export interface ContractNotes {
  /** Its trial period, its reason, its end. */
  facts: string[];
  /** What is to be decided or written by the direction. */
  toHandle: string[];
}

export function useContractNotes(): (contract: EmploymentContract) => ContractNotes {
  const t = useTranslations('hr');
  const { day, list } = useFormats();
  const deadlineText = useDeadlineText();
  const today = useSchoolClock().today();

  const endText = ({ endedOn, endReason, ...contract }: EmploymentContract): string | null => {
    const reason = endReason && nameOf(END_REASONS, endReason, t);
    const isOver = standingOfContract({ ...contract, endedOn }, today) === 'OVER';
    if (isOver) return reason && t('contracts.endedFor', { reason });
    if (!endedOn) return null;
    const leaves = { day: day(endedOn) };
    return reason ? t('contracts.leavesFor', { ...leaves, reason }) : t('contracts.leaves', leaves);
  };

  return (contract) => {
    const { fixedTermReason, trialEndDate, trialRenewedUntil } = contract;
    const deadline = deadlineText(contract);
    const trial = trialRenewedUntil ?? trialEndDate;
    const isOnTrial =
      trial && trial >= today && standingOfContract(contract, today) !== 'OVER' && !deadline;
    const missing = missingTerms(contract).map((term) => t(`contracts.needs.${term}`));
    return {
      facts: [
        fixedTermReason && nameOf(FIXED_TERM_REASONS, fixedTermReason, t),
        isOnTrial && t('contracts.trialUntil', { day: day(trial) }),
        endText(contract),
      ].filter((text): text is string => !!text),
      toHandle: [
        ...(deadline ? [deadline] : []),
        ...(missing.length > 0 ? [t('contracts.missing', { what: list(missing) })] : []),
      ],
    };
  };
}
