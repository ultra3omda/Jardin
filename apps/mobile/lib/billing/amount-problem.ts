import i18n from '@/lib/i18n';
import { typedAmount } from '@/lib/school/money';
import { isTooPrecise, readAmount } from './millimes';

/** Shows how an amount is typed. */
const EXAMPLE = 120.5;

/** What to say under a field where money is typed, when it holds none that can be recorded. */
export function amountProblem(typed: string): string | undefined {
  if (isTooPrecise(typed)) return i18n.t('fields.threeDecimals');
  return readAmount(typed)
    ? undefined
    : i18n.t('finance.writeAmount', { example: typedAmount(EXAMPLE) });
}

/** The same for what a cash desk holds, which may be nothing at all. */
export function countProblem(typed: string): string | undefined {
  if (isTooPrecise(typed)) return i18n.t('fields.threeDecimals');
  return readAmount(typed) === null
    ? i18n.t('finance.writeCount', { example: typedAmount(EXAMPLE) })
    : undefined;
}
