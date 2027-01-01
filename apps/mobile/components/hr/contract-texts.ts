import {
  deadlineOf,
  lastDayOfContract,
  missingTerms,
  nextSalary,
  salaryOn,
  standingOfContract,
} from '@ecole-saas/shared';

import type { EmploymentContract } from '@/lib/api/hr';
import { formatDay } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
import { formatAmount } from '@/lib/school/money';
import { END_REASONS, FIXED_TERM_REASONS, nameOf } from './labels';

/** What a contract says in words, for the direction and for its employee. */

/** « à partir du 01/09/2026 », or « du 01/09/2026 au 30/06/2027 » when the contract has an end. */
export function contractDays(contract: EmploymentContract): string {
  const first = formatDay(contract.startDate);
  const last = lastDayOfContract(contract);
  return last
    ? i18n.t('hr.days.between', { first, last: formatDay(last) })
    : i18n.t('hr.days.since', { day: first });
}

/** « 1 450,500 TND », or « 12,500 TND par heure » in a contract paid by the hour. */
export function contractPay(
  { currency, payBasis }: Pick<EmploymentContract, 'currency' | 'payBasis'>,
  value: string,
): string {
  const amount = formatAmount(Number(value), currency);
  return payBasis === 'HOURLY' ? i18n.t('hr.contracts.perHour', { amount }) : amount;
}

/**
 * What a contract pays today, and the next change: « Salaire de base : 1 450,500 TND, depuis le
 * 01/01/2027 », then « 1 500,000 TND dès le 01/09/2027 ».
 */
export function salaryLines(contract: EmploymentContract, today: string): string[] {
  const { baseSalary, since } = salaryOn(contract, today);
  const next = nextSalary(contract, today);
  const now = i18n.t('common.labelled', {
    label: i18n.t('hr.contracts.baseSalary'),
    value: contractPay(contract, baseSalary),
  });
  return [
    since ? listOf([now, i18n.t('hr.contracts.salarySince', { day: formatDay(since) })]) : now,
    ...(next
      ? [
          i18n.t('hr.contracts.salaryFrom', {
            salary: contractPay(contract, next.baseSalary),
            day: formatDay(next.effectiveOn),
          }),
        ]
      : []),
  ];
}

/** Why it ended, or the day somebody leaves. */
function endLine(contract: EmploymentContract, isOver: boolean): string | null {
  const { endedOn, endReason } = contract;
  const reason = endReason && nameOf(END_REASONS, endReason);
  if (isOver) return reason && i18n.t('hr.contracts.endedFor', { reason });
  if (!endedOn) return null;
  const day = formatDay(endedOn);
  return reason
    ? i18n.t('hr.contracts.leavesFor', { day, reason })
    : i18n.t('hr.contracts.leaves', { day });
}

/** What ends within thirty days, which somebody has to decide about. */
function deadlineLine(contract: EmploymentContract, today: string): string | null {
  const deadline = deadlineOf(contract, today);
  if (!deadline) return null;
  const day = formatDay(deadline.day);
  return deadline.kind === 'TRIAL'
    ? i18n.t('hr.contracts.trialUntil', { day })
    : i18n.t('hr.contracts.termSoon', { day });
}

interface ContractNotes {
  /** Its reason, its trial period, its end. */
  facts: (string | null)[];
  /** What is to be decided or written by the direction. */
  toHandle: string[];
}

/** What a contract says besides its days and its pay. */
export function contractNotes(contract: EmploymentContract, today: string): ContractNotes {
  const { fixedTermReason, trialEndDate, trialRenewedUntil } = contract;
  const isOver = standingOfContract(contract, today) === 'OVER';
  const deadline = deadlineLine(contract, today);
  const trial = trialRenewedUntil ?? trialEndDate;
  const isOnTrial = trial && trial >= today && !isOver && !deadline;
  const missing = missingTerms(contract).map((term) => i18n.t(`hr.contracts.needs.${term}`));
  return {
    facts: [
      fixedTermReason && nameOf(FIXED_TERM_REASONS, fixedTermReason),
      isOnTrial ? i18n.t('hr.contracts.trialUntil', { day: formatDay(trial) }) : null,
      endLine(contract, isOver),
    ],
    toHandle: [
      ...(deadline ? [deadline] : []),
      ...(missing.length > 0 ? [i18n.t('hr.contracts.missing', { what: listOf(missing) })] : []),
    ],
  };
}
