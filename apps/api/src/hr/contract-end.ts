import { BadRequestException } from '@nestjs/common';
import { ContractEndReason, ContractStatus, ContractType } from '@prisma/client';

import type { Terms } from './contract.mapper';
import { REFUSAL } from './hr-refusals';
import { schoolDay, schoolDayOf } from './school-days';

// The term of a contract is the one that was signed (`endDate`); its last day is the one really
// worked (`endedOn`), with the reason of it. A departure to come is planned: the contract runs
// until that day.

type Ending = Pick<Terms, 'status' | 'endDate' | 'endedOn' | 'endReason'>;
type Clock = { timeZone: string; now?: Date };

const isSame = (one: Date | null, other: Date | null): boolean =>
  one?.getTime() === other?.getTime();

const statusOn = (last: Date, today: Date): ContractStatus =>
  last <= today ? ContractStatus.ENDED : ContractStatus.ACTIVE;

/**
 * What ending a contract changes in it. Without a day, it stops today, or on the day that was
 * already known when that is past. Nothing changes in one that is ended already, unless another
 * day or a reason is given.
 */
export function endedTerms(
  contract: Ending & Pick<Terms, 'startDate'>,
  given: { endedOn?: string; endReason?: ContractEndReason },
  { timeZone, now = new Date() }: Clock,
): Partial<Pick<Terms, 'status' | 'endedOn' | 'endReason'>> {
  const isAsked = given.endedOn !== undefined || given.endReason !== undefined;
  if (contract.status === ContractStatus.ENDED && !isAsked) return {};
  const today = schoolDay(now, timeZone);
  if (contract.startDate > today) throw new BadRequestException(REFUSAL.CONTRACT_NOT_STARTED);

  const term = contract.endDate && schoolDay(contract.endDate, timeZone);
  const known = [term, contract.endedOn, today].filter((day): day is Date => day !== null);
  const last = given.endedOn
    ? schoolDayOf(given.endedOn, timeZone)
    : known.reduce((first, day) => (day < first ? day : first));
  // Nobody has to say why a contract stops on the day it was signed for.
  const reason = given.endReason ?? (isSame(last, term) ? ContractEndReason.TERM : undefined);
  return {
    status: statusOn(last, today),
    endedOn: last,
    ...(reason && { endReason: reason }),
  };
}

/**
 * What another term changes in a contract. One that is over runs again until a day to come, or
 * without an end: it was ended by mistake, or a notice period is paid. Phones already installed
 * know no other way; the last day, when it is sent too, has the last word.
 */
export function movedEnd(
  { status, endDate, endedOn }: Pick<Ending, 'status' | 'endDate' | 'endedOn'>,
  sent: string | null,
  { timeZone, now = new Date() }: Clock,
): Partial<Ending> {
  const end = sent ? schoolDayOf(sent, timeZone) : null;
  const written = endDate && schoolDay(endDate, timeZone);
  if (status !== ContractStatus.ENDED || isSame(end, written)) return { endDate: end };
  if (!end || end > schoolDay(now, timeZone)) return { endDate: end, ...RUNS_AGAIN };

  const followsItsTerm = !endedOn || endedOn > end || isSame(endedOn, written);
  return { endDate: end, ...(followsItsTerm && { endedOn: end }) };
}

const RUNS_AGAIN = {
  status: ContractStatus.ACTIVE,
  endedOn: null,
  endReason: null,
} satisfies Partial<Ending>;

/** What the direction corrects in the last day of a contract: without it, the contract runs again. */
export function correctedLastDay(
  { type, endDate, endedOn }: Pick<Terms, 'type' | 'endDate' | 'endedOn'>,
  sent: { endedOn?: string | null; endReason?: ContractEndReason | null },
  { timeZone, now = new Date() }: Clock,
): Partial<Ending> {
  if (sent.endedOn === null) {
    // Closing a contract used to write its last day as its term: an open-ended one has none.
    const wasItsTerm = endDate && isSame(schoolDay(endDate, timeZone), endedOn);
    const isOpenEnded = type !== ContractType.CDD;
    return endedOn ? { ...RUNS_AGAIN, ...(wasItsTerm && isOpenEnded && { endDate: null }) } : {};
  }
  const last = sent.endedOn === undefined ? endedOn : schoolDayOf(sent.endedOn, timeZone);
  if (!last) return {};
  return {
    ...(sent.endedOn && { endedOn: last, status: statusOn(last, schoolDay(now, timeZone)) }),
    ...(sent.endReason !== undefined && { endReason: sent.endReason }),
  };
}

/** The last day of a contract is one of its days. */
export function assertLastDayWithin(
  { startDate, endDate, endedOn }: Pick<Terms, 'startDate' | 'endDate' | 'endedOn'>,
  timeZone: string,
): void {
  if (!endedOn) return;
  if (endedOn < schoolDay(startDate, timeZone)) {
    throw new BadRequestException(REFUSAL.END_BEFORE_START);
  }
  if (endDate && endedOn > schoolDay(endDate, timeZone)) {
    throw new BadRequestException(REFUSAL.CONTRACT_ENDS_AFTER_TERM);
  }
}
