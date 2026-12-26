import { forwardRef } from 'react';

import { Select, type SelectProps } from '@/components/ui/select';

/** A list of choices of the gradebook: the `Select` of the site, under the name its pages know. */
export const SelectBox = forwardRef<HTMLSelectElement, SelectProps>((props, ref) => (
  <Select ref={ref} {...props} />
));
SelectBox.displayName = 'SelectBox';
