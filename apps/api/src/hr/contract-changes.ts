import { BadRequestException } from '@nestjs/common';
import { ContractType, PayBasis, Prisma } from '@prisma/client';

import { toDateColumn } from '../attendance/classroom/calendar-day';
import { assertLastDayWithin, correctedLastDay, movedEnd } from './contract-end';
import { lastDayOf } from './contract-in-force';
import {
  assertHasItsHours,
  assertHasItsReason,
  assertHasItsTerm,
  assertNoOther,
  assertStartsBeforeChanges,
  assertTrial,
} from './contract-rules';
import type { ContractRow, Terms } from './contract.mapper';
import type {
  CreateEmploymentContractDto,
  UpdateEmploymentContractDto,
} from './dto/employment-contract.dto';
import { REFUSAL } from './hr-refusals';
import { assertInOrder, schoolDayOf } from './school-days';

const dayColumn = (day: string | null | undefined): Date | null | undefined =>
  typeof day === 'string' ? toDateColumn(day) : day;

/** The reason of a fixed term goes with it: an open-ended contract keeps none. */
const reasonFor = <T>(type: ContractType, reason: T): T | null =>
  type === ContractType.CDD ? reason : null;

/** The terms of a new contract, held to every rule. */
export function signedTerms(
  dto: Omit<CreateEmploymentContractDto, 'userId'>,
  timeZone: string,
): Omit<Terms, 'status' | 'endedOn' | 'endReason'> {
  const { type, startDate, endDate } = dto;
  const terms = {
    type,
    startDate: schoolDayOf(startDate, timeZone),
    endDate: endDate ? schoolDayOf(endDate, timeZone) : null,
    baseSalary: new Prisma.Decimal(dto.baseSalary),
    payBasis: dto.payBasis ?? PayBasis.MONTHLY,
    weeklyHours: dto.weeklyHours ?? null,
    fixedTermReason: reasonFor(type, dto.fixedTermReason ?? null),
    trialEndDate: dayColumn(dto.trialEndDate) ?? null,
    trialRenewedUntil: dayColumn(dto.trialRenewedUntil) ?? null,
    notes: dto.notes ?? null,
  };
  assertInOrder(terms.startDate, terms.endDate);
  assertHasItsTerm(terms);
  assertHasItsReason(terms);
  assertHasItsHours(terms);
  assertTrial(terms, timeZone);
  return terms;
}

/** What was sent, as it is kept. A field left out is there all the same, without a value. */
export function correctedTerms(
  contract: ContractRow,
  sent: UpdateEmploymentContractDto,
  timeZone: string,
): Partial<Terms> {
  const { startDate, endDate, baseSalary, endedOn, endReason, ...rest } = sent;
  const type = sent.type ?? contract.type;
  return {
    ...rest,
    type,
    fixedTermReason: reasonFor(type, sent.fixedTermReason),
    trialEndDate: dayColumn(sent.trialEndDate),
    trialRenewedUntil: dayColumn(sent.trialRenewedUntil),
    ...(startDate !== undefined && { startDate: schoolDayOf(startDate, timeZone) }),
    ...(baseSalary !== undefined && { baseSalary: new Prisma.Decimal(baseSalary) }),
    ...(endDate !== undefined && movedEnd(contract, endDate, { timeZone })),
    // A last day that is sent wins over the one its term would give.
    ...correctedLastDay(
      endDate === undefined ? contract : { ...contract, endDate: null },
      { endedOn, endReason },
      { timeZone },
    ),
  };
}

const valueOf = (value: unknown): unknown => (value instanceof Date ? value.getTime() : value);

/** The terms of `before`, with those that are given in their place. */
export function withChanges(before: ContractRow, changes: Partial<Terms>): ContractRow {
  const given = Object.entries(changes).filter(([, value]) => value !== undefined);
  return { ...before, ...Object.fromEntries(given) };
}

/**
 * Only what changes is held to the rules: a contract written before them keeps the rest of its
 * terms open to correction, and one that stops earlier takes no day from another.
 */
export async function assertMayBecome(
  tx: Prisma.TransactionClient,
  before: ContractRow,
  after: ContractRow,
  timeZone: string,
): Promise<void> {
  const hasMoved = (...fields: (keyof Terms)[]): boolean =>
    fields.some((field) => valueOf(before[field]) !== valueOf(after[field]));

  if (hasMoved('startDate', 'endDate')) assertInOrder(after.startDate, after.endDate);
  if (hasMoved('type', 'endDate')) assertHasItsTerm(after);
  if (hasMoved('type', 'fixedTermReason')) assertHasItsReason(after);
  if (hasMoved('type', 'payBasis', 'weeklyHours')) assertHasItsHours(after);
  if (hasMoved('type', 'startDate', 'trialEndDate', 'trialRenewedUntil')) {
    assertTrial(after, timeZone);
  }
  if (hasMoved('payBasis') && before.salarySteps.length > 0) {
    throw new BadRequestException(REFUSAL.PAY_BASIS_WITH_SALARY_CHANGES);
  }
  if (!hasMoved('startDate', 'endDate', 'endedOn')) return;
  assertLastDayWithin(after, timeZone);
  if (hasMoved('startDate')) assertStartsBeforeChanges(after.startDate, before.salarySteps);

  const [stopped, stops] = [lastDayOf(before, timeZone), lastDayOf(after, timeZone)];
  const stopsEarlier = stops !== undefined && (!stopped || stops <= stopped);
  if (stopsEarlier && !hasMoved('startDate')) return;
  await assertNoOther(tx, before, after, timeZone);
}
