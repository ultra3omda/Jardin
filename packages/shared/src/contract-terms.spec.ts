import { describe, expect, it } from 'vitest';

import {
  deadlineOf,
  lastDayOfContract,
  lastRenewalDay,
  lastTrialDay,
  missingTerms,
  monthlyHours,
  standingOfContract,
  trialProblem,
} from './contract-terms';

describe('the trial period of a contract', () => {
  const contract = { type: 'CDI', startDate: '2026-09-01T00:00:00.000Z' };
  const problem = (trial: Partial<Parameters<typeof trialProblem>[0]>) =>
    trialProblem({ ...contract, ...trial })?.code ?? null;

  it('lasts six months at most, to the day', () => {
    expect(lastTrialDay('2026-09-01')).toBe('2027-02-28');
    expect(lastTrialDay('2026-03-01')).toBe('2026-08-31');
    expect(lastTrialDay('2026-01-15')).toBe('2026-07-14');
    // February has no 30th.
    expect(lastTrialDay('2026-08-31')).toBe('2027-02-28');

    expect(problem({ trialEndDate: '2027-02-28' })).toBeNull();
    expect(problem({ trialEndDate: '2027-03-01' })).toBe('TRIAL_TOO_LONG');
    expect(problem({ trialEndDate: '2026-08-31' })).toBe('TRIAL_BEFORE_START');
    expect(problem({ trialEndDate: '2026-09-01' })).toBeNull();
  });

  it('is renewed for as long as it lasted, counted in months then in days', () => {
    expect(lastRenewalDay('2026-09-01', '2027-02-28')).toBe('2027-08-31');
    expect(lastRenewalDay('2026-09-01', '2026-11-30')).toBe('2027-02-28');
    expect(lastRenewalDay('2026-09-01', '2026-09-15')).toBe('2026-09-30');
    expect(lastRenewalDay('2026-09-01', '2026-10-15')).toBe('2026-11-30');

    const trial = { trialEndDate: '2026-11-30' };
    expect(problem({ ...trial, trialRenewedUntil: '2027-02-28' })).toBeNull();
    expect(problem({ ...trial, trialRenewedUntil: '2027-03-01' })).toBe('TRIAL_RENEWAL_TOO_LONG');
    expect(problem({ ...trial, trialRenewedUntil: '2026-11-30' })).toBe('TRIAL_RENEWAL_TOO_EARLY');
    expect(problem({ trialRenewedUntil: '2026-11-30' })).toBe('TRIAL_RENEWAL_TOO_EARLY');
  });

  it('is not for a fixed term', () => {
    expect(problem({ type: 'CDD', trialEndDate: '2026-09-30' })).toBe('TRIAL_IN_FIXED_TERM');
    expect(problem({ type: 'CDD' })).toBeNull();
    expect(problem({ type: 'TEMPS_PARTIEL', trialEndDate: '2026-09-30' })).toBeNull();
  });
});

describe('the last day of a contract', () => {
  const signed = { status: 'ACTIVE', startDate: '2026-09-01', endDate: '2027-06-30' };

  it('is the one it stopped on, before its term', () => {
    expect(lastDayOfContract({ endDate: null })).toBeNull();
    expect(lastDayOfContract(signed)).toBe('2027-06-30');
    expect(lastDayOfContract({ ...signed, endedOn: '2027-01-15' })).toBe('2027-01-15');
  });

  it('says where it stands', () => {
    expect(standingOfContract(signed, '2026-08-31')).toBe('COMING');
    expect(standingOfContract(signed, '2027-06-30')).toBe('RUNNING');
    expect(standingOfContract(signed, '2027-07-01')).toBe('OVER');
    // A departure that is planned: the person works until that day.
    const leaving = { ...signed, endedOn: '2027-01-15' };
    expect(standingOfContract(leaving, '2027-01-15')).toBe('RUNNING');
    expect(standingOfContract(leaving, '2027-01-16')).toBe('OVER');
    expect(standingOfContract({ ...signed, status: 'ENDED' }, '2026-12-01')).toBe('OVER');
  });
});

describe('what a contract does not say', () => {
  const complete = {
    type: 'CDI',
    payBasis: 'MONTHLY',
    weeklyHours: null,
    fixedTermReason: null,
    endReason: null,
    endDate: null,
    endedOn: null,
  };

  it('is named when the law asks for it', () => {
    expect(missingTerms(complete)).toEqual([]);
    expect(missingTerms({ ...complete, type: 'CDD' })).toEqual(['fixedTermReason', 'endDate']);
    expect(missingTerms({ ...complete, type: 'TEMPS_PARTIEL' })).toEqual(['weeklyHours']);
    expect(missingTerms({ ...complete, payBasis: 'HOURLY' })).toEqual(['weeklyHours']);
    expect(missingTerms({ ...complete, endedOn: '2027-01-15' })).toEqual(['endReason']);
  });
});

describe('what ends soon', () => {
  const TODAY = '2027-01-20';
  const running = { status: 'ACTIVE', endDate: null, trialEndDate: null, trialRenewedUntil: null };

  it('is told thirty days ahead: a trial period, a renewed one or a term', () => {
    expect(deadlineOf(running, TODAY)).toBeNull();
    expect(deadlineOf({ ...running, trialEndDate: '2027-02-19' }, TODAY)).toEqual({
      kind: 'TRIAL',
      day: '2027-02-19',
    });
    expect(deadlineOf({ ...running, trialEndDate: '2027-02-20' }, TODAY)).toBeNull();
    expect(
      deadlineOf(
        { ...running, trialEndDate: '2027-02-01', trialRenewedUntil: '2027-05-01' },
        TODAY,
      ),
    ).toBeNull();
    expect(deadlineOf({ ...running, endDate: '2027-01-20T00:00:00.000Z' }, TODAY)).toEqual({
      kind: 'TERM',
      day: '2027-01-20',
    });
  });

  it('is not told once it has passed, or once the end is known', () => {
    expect(deadlineOf({ ...running, trialEndDate: '2027-01-19' }, TODAY)).toBeNull();
    const ending = { ...running, endDate: '2027-02-01' };
    expect(deadlineOf({ ...ending, endedOn: '2027-01-31' }, TODAY)).toBeNull();
    expect(deadlineOf({ ...ending, status: 'ENDED' }, TODAY)).toBeNull();
  });
});

it('counts the hours of a month as the minimum wage does', () => {
  expect(monthlyHours(48)).toBe(208);
  expect(monthlyHours(40)).toBeCloseTo(173.33, 2);
});
