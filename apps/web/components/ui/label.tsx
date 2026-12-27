'use client';

import * as React from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import { cva, type VariantProps } from 'class-variance-authority';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

const labelVariants = cva(
  'text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:text-disabled',
);

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> & VariantProps<typeof labelVariants>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cn(labelVariants(), className)} {...props} />
));
Label.displayName = LabelPrimitive.Root.displayName;

/**
 * Goes beside the label of a required field, not inside it, so that the name of the field stays
 * the label alone. Screen readers get the information from `required` or `aria-required`.
 */
function RequiredMark() {
  const t = useTranslations('common');
  return (
    <span aria-hidden="true" className="ms-1 text-xs font-normal text-muted-foreground">
      {t('required')}
    </span>
  );
}

export { Label, RequiredMark };
