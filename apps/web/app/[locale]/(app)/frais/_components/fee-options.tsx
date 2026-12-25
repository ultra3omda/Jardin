import type { FeeType } from '@/lib/api/fees';
import { groupByYear } from '@/lib/school/class-years';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';

interface Props {
  fees: readonly FeeType[];
  /** What to say of a fee besides its name, such as its amount. */
  describe?: (fee: FeeType) => string;
}

/**
 * The fees of a `<select>`, each under its school year: a school gives them the same name every
 * year, and assigning the one of last year would bill the wrong amount.
 */
export function FeeOptions({ fees, describe = ({ name }) => name }: Props) {
  return (
    <>
      {groupByYear(fees, useCurrentSchoolYear()).map(({ schoolYear, classes: feesOfYear }) => (
        <optgroup key={schoolYear} label={schoolYear}>
          {feesOfYear.map((fee) => (
            <option key={fee.id} value={fee.id}>
              {describe(fee)}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}
