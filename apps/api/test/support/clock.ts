import { afterAll, beforeAll, vi } from 'vitest';

/**
 * The day a file of tests lives in, whatever the day it runs: some rules look at how far a date
 * is from today. The clock goes on from there; that of the database does not move.
 */
export function itIs(now: string): void {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(now), shouldAdvanceTime: true });
  });
  afterAll(() => {
    vi.useRealTimers();
  });
}
