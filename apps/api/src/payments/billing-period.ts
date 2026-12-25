import type { BillingInterval } from '@prisma/client';

const MONTHS: Record<BillingInterval, number> = { MONTHLY: 1, YEARLY: 12 };

/**
 * When a period paid for ends. A month that starts on the 31st ends on the last
 * day of the next one, where the calendar would go on to the 3rd of the one after.
 */
export function endOfPeriod(start: Date, interval: BillingInterval): Date {
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + MONTHS[interval]);
  if (end.getUTCDate() !== start.getUTCDate()) end.setUTCDate(0);
  return end;
}
