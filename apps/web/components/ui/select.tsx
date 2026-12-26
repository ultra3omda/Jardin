import { ChevronDown } from 'lucide-react';
import * as React from 'react';

import { FIELD_CLASS, FIELD_HEIGHT } from '@/components/ui/field-styles';
import { cn } from '@/lib/utils';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  /** For the box around the list and its chevron: a width (`w-auto`, `sm:w-48`). */
  boxClassName?: string;
}

/**
 * A list to choose from: the `<select>` of the browser, so a phone opens its own wheel and the
 * keyboard works as everywhere, with the look and the height of `Input`. The chevron is ours: it
 * stands at the end of the field, on the left in Arabic.
 *
 *   <Select {...register('level')}>
 *     <option value="">{t('choose')}</option>
 *     …
 *   </Select>
 */
const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, boxClassName, children, ...props }, ref) => (
    <span className={cn('relative block w-full', boxClassName)}>
      <select
        ref={ref}
        className={cn('appearance-none pe-10', FIELD_HEIGHT, FIELD_CLASS, className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className={cn(
          'pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2',
          props.disabled ? 'text-disabled' : 'text-muted-foreground',
        )}
        aria-hidden="true"
      />
    </span>
  ),
);
Select.displayName = 'Select';

export { Select };
