import type { Prisma } from '@prisma/client';

const RANK_DIGITS = 6;

interface Series {
  tenantId: string;
  /** Calendar year, by the clock of the school. */
  year: number;
}

/**
 * Takes the next numbers of a school for a year, in order: "2026-000123". The
 * counter stays locked until the end of the caller's transaction, so that two
 * invoices never share a number, and that an invoice which is not written in the
 * end leaves no gap.
 */
export async function takeInvoiceNumbers(
  tx: Prisma.TransactionClient,
  { tenantId, year }: Series,
  count: number,
): Promise<string[]> {
  const [counter] = await tx.$queryRaw<{ lastNumber: number }[]>`
    INSERT INTO "invoice_counters" ("tenantId", "year", "lastNumber")
    VALUES (${tenantId}, ${year}, ${count})
    ON CONFLICT ("tenantId", "year")
    DO UPDATE SET "lastNumber" = "invoice_counters"."lastNumber" + EXCLUDED."lastNumber"
    RETURNING "lastNumber"
  `;
  const first = counter.lastNumber - count + 1;
  return Array.from({ length: count }, (_, i) => invoiceNumber(year, first + i));
}

const ranked = (rank: number): string => `-${String(rank).padStart(RANK_DIGITS, '0')}`;

/** The number of the invoice that a school made at that rank in the year: "2026-000123". */
export const invoiceNumber = (year: number, rank: number): string => `${year}${ranked(rank)}`;

const TYPED_NUMBER = /^(?:(\d{4})-)?(\d{1,6})$/;

/** What somebody who looks for "2026-000123", "2026-123" or "123" means; null for anything else. */
export function numberLike(typed: string): Prisma.InvoiceWhereInput['number'] | null {
  const [, year, rank] = TYPED_NUMBER.exec(typed.trim()) ?? [];
  if (!rank) return null;
  return year ? invoiceNumber(Number(year), Number(rank)) : { endsWith: ranked(Number(rank)) };
}
