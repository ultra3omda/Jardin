'use client';

import type { SchoolClass } from '@/lib/api/classes';
import { groupByYear } from '@/lib/school/class-years';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';

/**
 * The classes of a `<select>`. The same name comes back every year: as soon as several
 * years are offered, each class sits under the heading of its own.
 */
export function ClassOptions({ classes }: { classes: readonly SchoolClass[] }) {
  const years = groupByYear(classes, useCurrentSchoolYear());
  if (years.length < 2) return <>{classes.map(toOption)}</>;
  return (
    <>
      {years.map((year) => (
        <optgroup key={year.schoolYear} label={year.schoolYear}>
          {year.classes.map(toOption)}
        </optgroup>
      ))}
    </>
  );
}

function toOption({ id, name, level }: SchoolClass) {
  return (
    <option key={id} value={id}>
      {name === level ? name : `${name} (${level})`}
    </option>
  );
}
