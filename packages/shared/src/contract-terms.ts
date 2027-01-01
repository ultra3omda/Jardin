/**
 * What the law asks of a contract (Code du travail after law n° 2025-9): the cases of a fixed
 * term, the trial period, the day it really ended. The website, the phone and the API read and
 * check a contract with these same functions. A day is written `2027-01-31`.
 */

/** The three cases in which a contract may have a fixed term (article 6-4). */
export const FIXED_TERM_REASONS = ['INCREASE', 'REPLACEMENT', 'SEASONAL'] as const;
export type FixedTermReason = (typeof FIXED_TERM_REASONS)[number];

export const PAY_BASES = ['MONTHLY', 'HOURLY'] as const;
export type PayBasis = (typeof PAY_BASES)[number];

export const CONTRACT_END_REASONS = [
  'TERM',
  'RESIGNATION',
  'DISMISSAL',
  'AGREEMENT',
  'TRIAL',
  'RETIREMENT',
  'DEATH',
  'OTHER',
] as const;
export type ContractEndReason = (typeof CONTRACT_END_REASONS)[number];

const DAY_LENGTH = 'YYYY-MM-DD'.length;
const DAY_MS = 86_400_000;
const FIXED_TERM = 'CDD';
const PART_TIME = 'TEMPS_PARTIEL';

/** A trial period lasts six months at most, and is renewed once at most for as long. */
const TRIAL_MONTHS = 6;

const dayOf = (day: string): string => day.slice(0, DAY_LENGTH);

function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return dayOf(date.toISOString());
}

const daysBetween = (from: string, to: string): number =>
  (Date.parse(to) - Date.parse(from)) / DAY_MS;

/** The last of so many months that start on a day: 28/02/2027 for six months from 01/09/2026. */
function lastDayAfter(first: string, months: number): string {
  const [year, month, day] = first.split('-').map(Number);
  const last = Date.UTC(year, month - 1 + months, day - 1);
  // Six months from 31 August end with February, which has no 30th.
  const endOfMonth = Date.UTC(year, month + months, 0);
  return dayOf(new Date(Math.min(last, endOfMonth)).toISOString());
}

/** The last day a trial period may have. */
export const lastTrialDay = (startDate: string): string =>
  lastDayAfter(dayOf(startDate), TRIAL_MONTHS);

/** The last day of a renewal as long as the trial period itself. */
export function lastRenewalDay(startDate: string, trialEndDate: string): string {
  const [start, end] = [dayOf(startDate), dayOf(trialEndDate)];
  let months = 0;
  while (lastDayAfter(start, months + 1) <= end) months += 1;
  const daysLeft = daysBetween(lastDayAfter(start, months), end);
  return addDays(lastDayAfter(addDays(end, 1), months), daysLeft);
}

export interface TrialTerms {
  type: string;
  startDate: string;
  trialEndDate?: string | null;
  trialRenewedUntil?: string | null;
}

/** The refusals of the API, under their codes. */
export type TrialProblem =
  | { field: 'trialEndDate'; code: 'TRIAL_IN_FIXED_TERM' | 'TRIAL_BEFORE_START' | 'TRIAL_TOO_LONG' }
  | { field: 'trialRenewedUntil'; code: 'TRIAL_RENEWAL_TOO_EARLY' | 'TRIAL_RENEWAL_TOO_LONG' };

/** What is wrong with a trial period; `null` when nothing is. */
export function trialProblem({
  type,
  startDate,
  trialEndDate,
  trialRenewedUntil,
}: TrialTerms): TrialProblem | null {
  const [end, renewed] = [trialEndDate && dayOf(trialEndDate), trialRenewedUntil];
  if (type === FIXED_TERM && end) return { field: 'trialEndDate', code: 'TRIAL_IN_FIXED_TERM' };
  if (end && end < dayOf(startDate)) return { field: 'trialEndDate', code: 'TRIAL_BEFORE_START' };
  if (end && end > lastTrialDay(startDate))
    return { field: 'trialEndDate', code: 'TRIAL_TOO_LONG' };
  if (!renewed) return null;
  if (!end || dayOf(renewed) <= end) {
    return { field: 'trialRenewedUntil', code: 'TRIAL_RENEWAL_TOO_EARLY' };
  }
  return dayOf(renewed) > lastRenewalDay(startDate, end)
    ? { field: 'trialRenewedUntil', code: 'TRIAL_RENEWAL_TOO_LONG' }
    : null;
}

export interface ContractEnds {
  /** The term that was signed. */
  endDate?: string | null;
  /** The last day really worked. */
  endedOn?: string | null;
}

/** The last day of a contract: the one it stopped on, or else its term; none when it has neither. */
export function lastDayOfContract({ endDate, endedOn }: ContractEnds): string | null {
  const days = [endDate, endedOn].flatMap((day) => (day ? [dayOf(day)] : []));
  return days.sort()[0] ?? null;
}

export type ContractStanding = 'COMING' | 'RUNNING' | 'OVER';

/** Where a contract stands today: once its last day has passed it is over, closed or not. */
export function standingOfContract(
  { status, startDate, ...ends }: ContractEnds & { status: string; startDate: string },
  today: string,
): ContractStanding {
  const last = lastDayOfContract(ends);
  if (status === 'ENDED' || (last && last < today)) return 'OVER';
  return dayOf(startDate) > today ? 'COMING' : 'RUNNING';
}

/** Whether its weekly hours have to be written: nothing else says how much is worked. */
export const needsWeeklyHours = ({ type, payBasis }: { type: string; payBasis: string }): boolean =>
  type === PART_TIME || payBasis === 'HOURLY';

export interface LegalTerms extends ContractEnds {
  type: string;
  payBasis: string;
  weeklyHours: number | null;
  fixedTermReason: string | null;
  endReason: string | null;
}

export type MissingTerm = 'fixedTermReason' | 'endDate' | 'weeklyHours' | 'endReason';

/** What the law asks and a contract written before does not say: shown, never refused. */
export function missingTerms(contract: LegalTerms): MissingTerm[] {
  const { type, endDate, endedOn, weeklyHours, fixedTermReason, endReason } = contract;
  const isFixedTerm = type === FIXED_TERM;
  return [
    ...(isFixedTerm && !fixedTermReason ? (['fixedTermReason'] as const) : []),
    ...(isFixedTerm && !endDate ? (['endDate'] as const) : []),
    ...(needsWeeklyHours(contract) && weeklyHours === null ? (['weeklyHours'] as const) : []),
    ...(endedOn && !endReason ? (['endReason'] as const) : []),
  ];
}

/** How long before a trial period or a term ends the direction is told. */
export const NOTICE_DAYS = 30;

export type ContractDeadline = { kind: 'TRIAL' | 'TERM'; day: string };

/** What ends soon in a contract that nobody has closed: its trial period, or else its term. */
export function deadlineOf(
  {
    trialEndDate,
    trialRenewedUntil,
    endDate,
    endedOn,
    status,
  }: Omit<TrialTerms, 'type' | 'startDate'> & ContractEnds & { status: string },
  today: string,
): ContractDeadline | null {
  if (status === 'ENDED' || endedOn) return null;
  const until = addDays(today, NOTICE_DAYS);
  const isSoon = (day: string | null): day is string => !!day && day >= today && day <= until;
  const trial = trialRenewedUntil ?? trialEndDate ?? null;
  const trialDay = trial && dayOf(trial);
  if (isSoon(trialDay)) return { kind: 'TRIAL', day: trialDay };
  const term = endDate ? dayOf(endDate) : null;
  return isSoon(term) ? { kind: 'TERM', day: term } : null;
}

const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;

/** The hours of an average month: 173.33 for 40 a week, as the minimum wage counts them. */
export const monthlyHours = (weeklyHours: number): number =>
  (weeklyHours * WEEKS_PER_YEAR) / MONTHS_PER_YEAR;
