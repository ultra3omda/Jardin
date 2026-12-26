import { forwardRef } from 'react';

import { Select, type SelectProps } from '@/components/ui/select';
import type { ClassGroup } from '@/lib/api/classroom';
import { cn } from '@/lib/utils';

export interface ClassSelectProps extends Omit<SelectProps, 'onChange' | 'children'> {
  groups: ClassGroup[];
  onChange: (classId: string) => void;
  /** Label of the choice that stands for no class in particular. */
  noClass?: string;
}

/**
 * Choice of a class, with the school year it belongs to. As wide as its longest name in a line of
 * filters, and as wide as its field in a form.
 */
export const ClassSelect = forwardRef<HTMLSelectElement, ClassSelectProps>(function ClassSelect(
  { groups, onChange, noClass, className, boxClassName = 'w-auto', ...props },
  ref,
) {
  return (
    <Select
      {...props}
      ref={ref}
      boxClassName={boxClassName}
      // Last, so that no look given by a page takes the room of the chevron.
      className={cn(className, 'pe-10')}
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
    </Select>
  );
});
