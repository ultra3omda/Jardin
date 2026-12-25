import { z } from 'zod';

import { amountField, countField } from '@/lib/validation/typed-amount';

/** As long, and as many, as the API accepts. */
export const LONGEST_TITLE = 200;
export const LONGEST_LABEL = 200;
export const LONGEST_NOTES = 1000;
export const MOST_LINES = 100;
const HIGHEST_QUANTITY = 9_999;
const MILLIMES = 1000;

/** A line while it is typed: `null` where nothing is, `NaN` where it does not read as a number. */
export interface TypedLine {
  label: string;
  quantity: number | null;
  unitPrice: number | null;
}

export const EMPTY_LINE: TypedLine = { label: '', quantity: 1, unitPrice: null };

const filledLine = z.object({
  label: z.string().trim().min(1).max(LONGEST_LABEL),
  quantity: countField({ max: HIGHEST_QUANTITY }),
  unitPrice: amountField(),
});

const isUntouched = ({ label, unitPrice }: TypedLine) => !label.trim() && unitPrice === null;

/** Whatever its field holds: what is wrong with it is told with the rest of its line. */
const typedNumber = z.number().or(z.nan()).nullable();

/**
 * The lines somebody filled, one at least. A line with a price and no label is not left out in
 * silence: it is in the total on screen, and would be missing from the invoice.
 */
const lines = z
  .array(z.object({ label: z.string(), quantity: typedNumber, unitPrice: typedNumber }))
  .transform((typed, context) => {
    const isBlank = typed.every(isUntouched);
    return typed.flatMap((line, index) => {
      if (isUntouched(line) && !(isBlank && index === 0)) return [];
      const read = filledLine.safeParse(line);
      if (read.success) return [read.data];
      for (const issue of read.error.issues) {
        // Without its message, which zod wrote in English: the form says it in its language.
        context.addIssue({ ...issue, message: undefined, path: [index, ...issue.path] });
      }
      return [];
    });
  });

export const invoiceSchema = z.object({
  title: z.string().trim().min(1).max(LONGEST_TITLE),
  studentId: z.string(),
  dueDate: z.string().min(1),
  notes: z.string().trim().max(LONGEST_NOTES),
  lines,
});

export type TypedInvoice = z.input<typeof invoiceSchema>;
export type ReadInvoice = z.output<typeof invoiceSchema>;

/** What the lines add up to while they are typed. Counted in millimes: 0.1 + 0.2 is not 0.3. */
export function totalOf(typed: TypedLine[]): number {
  const millimes = typed.reduce((sum, { quantity, unitPrice }) => {
    // `NaN` too counts for nothing.
    const price = Math.round((unitPrice || 0) * MILLIMES);
    return sum + price * Math.trunc(quantity || 0);
  }, 0);
  return millimes / MILLIMES;
}
