import * as React from 'react';

import { FIELD_CLASS, FIELD_HEIGHT } from '@/components/ui/field-styles';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex py-2 file:border-0 file:bg-transparent file:text-sm file:font-medium',
          FIELD_HEIGHT,
          FIELD_CLASS,
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export { Input };
