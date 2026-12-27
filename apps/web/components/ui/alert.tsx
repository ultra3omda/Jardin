import * as React from 'react';

import { Notice } from '@/components/ui/notice';
import { cn } from '@/lib/utils';

interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'destructive' | null;
}

const AlertTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    // The level it had before `Notice`: pages count on it.
    <h5 ref={ref} className={cn('mb-1 font-semibold', className)} {...props} />
  ),
);
AlertTitle.displayName = 'AlertTitle';

const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('text-sm [&_p]:leading-relaxed', className)} {...props} />
));
AlertDescription.displayName = 'AlertDescription';

/** A leading icon, as the pages wrote it before `Notice` drew the shape of each meaning. */
function withoutOwnIcon(children: React.ReactNode): React.ReactNode {
  const [first, ...rest] = React.Children.toArray(children);
  const isPart =
    React.isValidElement(first) && (first.type === AlertTitle || first.type === AlertDescription);
  return rest.length > 0 && React.isValidElement(first) && !isPart ? rest : children;
}

/**
 * A message that interrupts. Drawn by `Notice`, which new code uses directly: red when it
 * refuses (`destructive`), blue otherwise, with the shape of its meaning in place of the icon it
 * was given.
 */
const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ variant, role = 'alert', children, ...props }, ref) => (
    <Notice
      ref={ref}
      role={variant === 'destructive' ? 'negative' : 'info'}
      announce={role}
      {...props}
    >
      {withoutOwnIcon(children)}
    </Notice>
  ),
);
Alert.displayName = 'Alert';

export { Alert, AlertTitle, AlertDescription };
