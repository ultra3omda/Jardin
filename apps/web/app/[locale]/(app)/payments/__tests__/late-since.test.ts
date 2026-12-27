import { describe, expect, it } from 'vitest';

import { lateSince } from '../family-invoices';

const invoice = (dueDate: string, isOverdue: boolean) => ({ dueDate, isOverdue });

describe('since when a family is late', () => {
  it('is the due day of the oldest invoice that the API says is late', () => {
    expect(
      lateSince([
        invoice('2026-10-05T00:00:00.000Z', true),
        invoice('2026-09-05T00:00:00.000Z', true),
        // Older, but not late: paid, or cancelled.
        invoice('2026-08-05T00:00:00.000Z', false),
      ]),
    ).toBe('2026-09-05T00:00:00.000Z');
  });

  it('is nothing when no invoice is late', () => {
    expect(lateSince([invoice('2026-08-05T00:00:00.000Z', false)])).toBeUndefined();
    expect(lateSince([])).toBeUndefined();
  });
});
