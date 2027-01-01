import { incomeTaxOn, solidarityOn, taxableIncome } from './annual-tax';
import type { DatedRules } from './legal';
import { dividedBy, repeated, sumOf } from './millimes';
import type { Millimes } from './millimes';
import { PAYSLIP_LINE_CODES } from './types';
import type { ComputedLine, FamilySituation } from './types';

/** What one month brings to the tax: the usual pay, then the bonuses and arrears. */
export interface TaxedMonth {
  usual: { taxable: Millimes; contributions: Millimes };
  exceptional: { taxable: Millimes; contributions: Millimes };
  family: FamilySituation;
}

export interface Withholding {
  taxableYear: Millimes;
  lines: ComputedLine[];
}

interface TaxedYear {
  taxable: Millimes;
  tax: Millimes;
  solidarity: Millimes;
}

/** A year of this usual pay, with or without the exceptional one. */
function yearOf(month: TaxedMonth, isWithExceptional: boolean, rules: DatedRules): TaxedYear {
  const pays = rules.paysPerYear.value;
  const { usual, exceptional, family } = month;
  const added = isWithExceptional ? exceptional : { taxable: 0, contributions: 0 };
  const year = {
    grossTaxable: sumOf([repeated(usual.taxable, pays), added.taxable]),
    socialContributions: sumOf([repeated(usual.contributions, pays), added.contributions]),
    family,
  };
  const taxable = taxableIncome(year, rules);
  return {
    taxable,
    tax: incomeTaxOn(taxable, rules.incomeTaxScale.value),
    solidarity: solidarityOn(taxable, rules.solidarity.value),
  };
}

/**
 * The income tax and the solidarity contribution held back from a month: those of the year over
 * the number of pays and, for an exceptional pay, all that it adds to those of the year. An
 * exceptional pay that would lower them, contributory but not taxable, gives nothing back.
 */
export function withholdingOn(month: TaxedMonth, rules: DatedRules): Withholding {
  const pays = rules.paysPerYear.value;
  const usual = yearOf(month, false, rules);
  const all = yearOf(month, true, rules);
  const added = all.taxable - usual.taxable;
  const lines: ComputedLine[] = [
    {
      code: PAYSLIP_LINE_CODES.incomeTax,
      base: usual.taxable,
      rate: null,
      amount: dividedBy(usual.tax, pays),
    },
    {
      code: PAYSLIP_LINE_CODES.incomeTaxOnExceptional,
      base: added,
      rate: null,
      amount: all.tax - usual.tax,
    },
    {
      code: PAYSLIP_LINE_CODES.solidarity,
      base: usual.taxable,
      rate: rules.solidarity.value.rate,
      amount: dividedBy(usual.solidarity, pays),
    },
    // No rate: a pay that passes the threshold owes the contribution on the whole year.
    {
      code: PAYSLIP_LINE_CODES.solidarityOnExceptional,
      base: added,
      rate: null,
      amount: all.solidarity - usual.solidarity,
    },
  ];
  return { taxableYear: usual.taxable, lines: lines.filter(({ amount }) => amount > 0) };
}
