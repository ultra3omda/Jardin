import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The main action. A school replaces its colour; under the pointer it is one step darker. */
const MAIN = 'bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-active';
/** A quiet button has nothing behind it, switched off or not. */
const NO_BACKGROUND_WHEN_OFF = 'disabled:bg-transparent';

const buttonVariants = cva(
  // Only the size under the finger moves: a colour changes at once.
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-semibold ring-offset-background duration-press ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:border-transparent disabled:bg-sunken disabled:text-disabled motion-safe:transition-transform motion-safe:active:scale-[0.98]',
  {
    variants: {
      variant: {
        default: MAIN,
        destructive: 'bg-negative-solid text-negative-on-solid hover:bg-negative-solid-hover',
        outline: 'border border-control bg-card text-foreground hover:bg-sunken',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: cn('text-primary hover:bg-accent', NO_BACKGROUND_WHEN_OFF),
        link: cn('text-primary underline-offset-4 hover:underline', NO_BACKGROUND_WHEN_OFF),
        // Was the coral of the public site. Coral no longer acts (ADR 0019): the same as `default`.
        accent: MAIN,
      },
      size: {
        default: 'h-11 px-4',
        // In a dense table only: under 44 pixels, a finger misses it.
        sm: 'h-9 px-3',
        lg: 'h-[3.25rem] px-6 text-base',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /**
   * While what it sent is not answered: it keeps its width and its name, shows a wheel and
   * ignores the clicks. It is not switched off, which would take the focus away from it.
   */
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, loading = false, onClick, children, ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button';
    const busy = loading && {
      'aria-busy': true,
      'aria-disabled': true,
      // A click on a submit button sends its form, and a link under `asChild` has a click of its
      // own: both are stopped before they are heard.
      onClickCapture: (event: React.MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        event.stopPropagation();
      },
    };
    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size }),
          loading && 'relative cursor-progress',
          className,
        )}
        ref={ref}
        onClick={onClick}
        {...props}
        {...busy}
      >
        {loading && !asChild ? <Busy>{children}</Busy> : children}
      </Comp>
    );
  },
);
Button.displayName = 'Button';

/** The words stay where they were, unseen, so the button keeps its width; the wheel turns over them. */
function Busy({ children }: { children: React.ReactNode }) {
  return (
    <>
      <span className="inline-flex items-center gap-2 opacity-0">{children}</span>
      <Loader2
        className="absolute inset-0 m-auto h-5 w-5 motion-safe:animate-spin"
        aria-hidden="true"
      />
    </>
  );
}

export { Button, buttonVariants };
