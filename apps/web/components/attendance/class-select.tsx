import { forwardRef } from 'react';

import type { ClassGroup } from '@/lib/api/classroom';
import { cn } from '@/lib/utils';

export interface ClassSelectProps extends Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  'onChange' | 'children'
> {
  groups: ClassGroup[];
  onChange: (classId: string) => void;
  /** Label of the choice that stands for no class in particular. */
  noClass?: string;
}

/** Choice of a class, with the school year it belongs to. */
export const ClassSelect = forwardRef<HTMLSelectElement, ClassSelectProps>(function ClassSelect(
  { groups, onChange, noClass, className, ...props },
  ref,
) {
  return (
    <select
      {...props}
      ref={ref}
      className={cn('h-10 rounded-md border bg-white px-3 text-sm', className)}
      onChange={(event) => onChange(event.target.value)}
    >
      {noClass && <option value="">{noClass}</option>}
      {groups.map(({ label, classes }) => (
        <optgroup key={label} label={label}>
          {classes.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
});
