import { BadRequestException } from '@nestjs/common';
import { ContractStatus, ContractType } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { assertLastDayWithin, correctedLastDay, endedTerms, movedEnd } from './contract-end';

const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);
const CLOCK = { timeZone: 'Africa/Tunis', now: new Date('2026-12-23T09:00:00.000Z') };
const TODAY = day('2026-12-23');
const { ACTIVE, ENDED } = ContractStatus;

const signed = {
  type: ContractType.CDI as ContractType,
  status: ACTIVE as ContractStatus,
  startDate: day('2025-09-01'),
  endDate: null as Date | null,
  endedOn: null as Date | null,
  endReason: null,
};

describe('ending a contract', () => {
  const ended = (
    contract: Partial<typeof signed>,
    given: Parameters<typeof endedTerms>[1] = {},
  ): ReturnType<typeof endedTerms> => endedTerms({ ...signed, ...contract }, given, CLOCK);

  it('stops it today, and keeps the term it was signed for', () => {
    expect(ended({})).toEqual({ status: ENDED, endedOn: TODAY });
    expect(ended({ endDate: day('2027-06-30') })).toEqual({ status: ENDED, endedOn: TODAY });
  });

  it('stops one whose term is past on that day, which is its reason', () => {
    expect(ended({ endDate: day('2026-06-30') })).toEqual({
      status: ENDED,
      endedOn: day('2026-06-30'),
      endReason: 'TERM',
    });
  });

  it('takes the day and the reason that are given', () => {
    const given = { endedOn: '2026-12-10', endReason: 'RESIGNATION' } as const;

    expect(ended({}, given)).toEqual({
      status: ENDED,
      endedOn: day('2026-12-10'),
      endReason: 'RESIGNATION',
    });
  });

  it('lets it run until a last day to come', () => {
    const planned = { status: ACTIVE, endedOn: day('2027-01-15'), endReason: 'RESIGNATION' };

    expect(ended({}, { endedOn: '2027-01-15', endReason: 'RESIGNATION' })).toEqual(planned);
    // The account is closed before that day.
    expect(ended({ endedOn: day('2027-01-15') })).toEqual({ status: ENDED, endedOn: TODAY });
    expect(ended({ endedOn: day('2026-12-01') })).toMatchObject({ endedOn: day('2026-12-01') });
  });

  it('changes nothing in one already ended, unless it is told more of it', () => {
    const over = { status: ENDED, endedOn: day('2026-11-10') };

    expect(ended(over)).toEqual({});
    expect(ended(over, { endReason: 'DISMISSAL' })).toMatchObject({
      endedOn: day('2026-11-10'),
      endReason: 'DISMISSAL',
    });
  });

  it('is refused for one that has not started', () => {
    expect(() => ended({ startDate: day('2027-01-01') })).toThrow(BadRequestException);
  });

  it('is a day of the contract', () => {
    const check = (endedOn: string, endDate: string | null = null) =>
      assertLastDayWithin(
        { ...signed, endedOn: day(endedOn), endDate: endDate ? day(endDate) : null },
        CLOCK.timeZone,
      );

    expect(() => check('2025-09-01')).not.toThrow();
    expect(() => check('2027-06-30', '2027-06-30')).not.toThrow();
    expect(() => check('2025-08-31')).toThrow(/date de fin/);
    expect(() => check('2027-07-01', '2027-06-30')).toThrow(/fin prévue/);
  });
});

describe('moving the term of a contract that is over', () => {
  const over = { status: ENDED, endDate: day('2026-11-10'), endedOn: day('2026-11-10') };
  const again = { status: ACTIVE, endedOn: null, endReason: null };
  const moved = (contract: Parameters<typeof movedEnd>[0], end: string | null) =>
    movedEnd(contract, end, CLOCK);

  it('makes it run again, until a day to come or without an end', () => {
    expect(moved(over, '2027-01-10')).toEqual({ ...again, endDate: day('2027-01-10') });
    expect(moved(over, null)).toEqual({ ...again, endDate: null });
  });

  it('leaves it over when it only stopped another day than the one written', () => {
    expect(moved(over, '2026-12-10')).toEqual({
      endDate: day('2026-12-10'),
      endedOn: day('2026-12-10'),
    });
    // Somebody who had left before their term.
    const left = { ...over, endedOn: day('2026-10-01') };
    expect(moved(left, '2026-12-23')).toEqual({ endDate: day('2026-12-23') });
    expect(moved(left, '2026-09-15')).toMatchObject({ endedOn: day('2026-09-15') });
  });

  it('leaves it over when the same end is sent again', () => {
    // Stopped early, it still has the end it was signed for, written as the phones used to.
    const early = { ...over, endDate: new Date('2027-06-29T23:00:00.000Z') };

    expect(moved(early, '2027-06-30')).toEqual({ endDate: day('2027-06-30') });
  });

  it('only changes the end of one that runs', () => {
    const running = { status: ACTIVE, endDate: null, endedOn: null };

    expect(moved(running, '2027-01-10')).toEqual({ endDate: day('2027-01-10') });
  });
});

describe('correcting the last day of a contract', () => {
  const over = { ...signed, endedOn: day('2026-11-10') };
  const again = { status: ACTIVE, endedOn: null, endReason: null };
  const corrected = (
    contract: Partial<typeof signed>,
    sent: Parameters<typeof correctedLastDay>[1],
  ) => correctedLastDay({ ...over, ...contract }, sent, CLOCK);

  it('moves it, before today or after', () => {
    expect(corrected({}, { endedOn: '2026-11-20' })).toEqual({
      endedOn: day('2026-11-20'),
      status: ENDED,
    });
    expect(corrected({}, { endedOn: '2026-12-31', endReason: 'AGREEMENT' })).toEqual({
      endedOn: day('2026-12-31'),
      status: ACTIVE,
      endReason: 'AGREEMENT',
    });
  });

  it('makes the contract run again without it', () => {
    expect(corrected({}, { endedOn: null })).toEqual(again);
    expect(corrected({ endDate: day('2027-06-30') }, { endedOn: null })).toEqual(again);
    // Closing used to write the last day as the term of an open-ended contract.
    const old = { endDate: day('2026-11-10') };
    expect(corrected(old, { endedOn: null })).toEqual({ ...again, endDate: null });
    expect(corrected({ ...old, type: ContractType.CDD }, { endedOn: null })).toEqual(again);
  });

  it('keeps a reason only for a contract that has a last day', () => {
    expect(corrected({}, { endReason: 'RETIREMENT' })).toEqual({ endReason: 'RETIREMENT' });
    expect(corrected({ endedOn: null }, { endReason: 'RETIREMENT' })).toEqual({});
    expect(corrected({ endedOn: null }, { endedOn: null })).toEqual({});
    expect(corrected({}, {})).toEqual({});
  });
});
