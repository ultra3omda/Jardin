import type { DatedRules, SolidarityRule, TaxBracket } from './legal';
import { repeated, shareOf, sumOf, sumOfShares } from './millimes';
import type { Millimes } from './millimes';
import type { FamilySituation } from './types';

/**
 * The tax and the solidarity contribution of a whole year. Each amount of the year is rounded
 * once: it is a step that the payslip shows, and that a month then divides.
 */

/** The taxable pay of a year, before any deduction. */
export interface YearOfPay {
  grossTaxable: Millimes;
  socialContributions: Millimes;
  family: FamilySituation;
}

/** Each slice of the income at its own rate. */
export function incomeTaxOn(taxable: Millimes, scale: readonly TaxBracket[]): Millimes {
  return sumOfShares(
    scale.map(({ above, rate }, rank) => {
      const top = Math.min(taxable, scale[rank + 1]?.above ?? taxable);
      return { amount: Math.max(0, top - above), rate };
    }),
  );
}

/** Nothing up to the threshold; above it, the rate bears on the whole income. */
export function solidarityOn(taxable: Millimes, { rate, exemptUpTo }: SolidarityRule): Millimes {
  return taxable > exemptUpTo ? shareOf(taxable, rate) : 0;
}

/**
 * What a family takes off the income, for the head of the family only. The law counts four
 * children: the students are counted first, the disabled ones on top of the four. That order is
 * for the accountant to confirm.
 */
export function familyDeduction(family: FamilySituation, rules: DatedRules): Millimes {
  if (!family.isHeadOfFamily) return 0;
  const { amount, maximumChildren } = rules.childDeduction.value;
  const students = Math.min(family.studentChildren, maximumChildren);
  const others = Math.min(family.dependentChildren, maximumChildren - students);
  return sumOf([
    rules.headOfFamilyDeduction.value,
    repeated(rules.studentChildDeduction.value, students),
    repeated(amount, others),
    repeated(rules.disabledChildDeduction.value, family.disabledChildren),
  ]);
}

/** Pay less contributions, less professional expenses, less the family; never below zero. */
export function taxableIncome(year: YearOfPay, rules: DatedRules): Millimes {
  const { rate, yearlyMaximum } = rules.professionalExpenses.value;
  const afterContributions = Math.max(0, year.grossTaxable - year.socialContributions);
  const expenses = Math.min(shareOf(afterContributions, rate), yearlyMaximum);
  return Math.max(0, afterContributions - expenses - familyDeduction(year.family, rules));
}
