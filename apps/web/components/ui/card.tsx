import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

/** What lies on the page has no shadow: a hairline is enough (MASTER.md § 6). */
const LAID = 'rounded-lg border border-hairline bg-card text-card-foreground';
/** A card that opens rises under the pointer, and shows where the keyboard is. */
const OPENS =
  'cursor-pointer ring-offset-background hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

/** 16 pixels on a phone, 20 beyond: `auto` follows the screen. */
const PADDING = { none: '', sm: 'p-4', md: 'p-5', auto: 'p-4 sm:p-5' } as const;

interface SurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The whole card opens something: it is then a link or a button, given with `asChild`. */
  interactive?: boolean;
  /** Takes the look of the card onto its only child: `<Surface asChild><Link …/></Surface>`. */
  asChild?: boolean;
}

interface PaddedSurfaceProps extends SurfaceProps {
  padding?: keyof typeof PADDING;
}

/**
 * A card with its margin: one object that can be opened or acted on. A group of figures, a
 * title or a paragraph lie on the paper without one.
 */
const Surface = React.forwardRef<HTMLDivElement, PaddedSurfaceProps>(
  ({ className, interactive = false, asChild = false, padding = 'auto', ...props }, ref) => {
    const Comp = asChild ? Slot : 'div';
    return (
      <Comp
        ref={ref}
        className={cn(LAID, PADDING[padding], interactive && OPENS, className)}
        {...props}
      />
    );
  },
);
Surface.displayName = 'Surface';

/** A card made of parts, each with its own margin: `CardHeader`, `CardContent`, `CardFooter`. */
const Card = React.forwardRef<HTMLDivElement, SurfaceProps>((props, ref) => (
  <Surface ref={ref} padding="none" {...props} />
));
Card.displayName = 'Card';

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col space-y-1 p-4 sm:p-5', className)} {...props} />
  ),
);
CardHeader.displayName = 'CardHeader';

interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  /** The level it has in its page, whose headings must not skip any. */
  as?: 'h1' | 'h2' | 'h3';
}

const CardTitle = React.forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ as: Heading = 'h3', className, ...props }, ref) => (
    <Heading ref={ref} className={cn('text-base font-semibold leading-6', className)} {...props} />
  ),
);
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn('text-sm text-muted-foreground', className)} {...props} />
));
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('p-4 pt-0 sm:p-5 sm:pt-0', className)} {...props} />
  ),
);
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex items-center p-4 pt-0 sm:p-5 sm:pt-0', className)}
      {...props}
    />
  ),
);
CardFooter.displayName = 'CardFooter';

export { Card, Surface, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
