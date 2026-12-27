import { cn } from '@/lib/utils';

import { DRAWINGS, type PictoName } from './drawings';
import type { PictoColour, PictoShape } from './shape';

/** Written whole: Tailwind only paints the classes that it can read. */
const FILL: Record<PictoColour, string> = {
  ink: 'fill-picto-ink',
  teal: 'fill-picto-teal',
  mint: 'fill-picto-mint',
  coral: 'fill-picto-coral',
  peach: 'fill-picto-peach',
  sun: 'fill-picto-sun',
  amber: 'fill-picto-amber',
  cream: 'fill-picto-cream',
  sky: 'fill-picto-sky',
};
const STROKE: Record<PictoColour, string> = {
  ink: 'stroke-picto-ink',
  teal: 'stroke-picto-teal',
  mint: 'stroke-picto-mint',
  coral: 'stroke-picto-coral',
  peach: 'stroke-picto-peach',
  sun: 'stroke-picto-sun',
  amber: 'stroke-picto-amber',
  cream: 'stroke-picto-cream',
  sky: 'stroke-picto-sky',
};

interface PictoProps {
  name: PictoName;
  className?: string;
}

/** One of the signs of Klasso. The words beside it say the same: it is for the eyes only. */
export function Picto({ name, className }: PictoProps) {
  const shapes: PictoShape[] = DRAWINGS[name];
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('h-6 w-6 shrink-0', className)}>
      {shapes.map(([colour, outline, strokeWidth], index) =>
        strokeWidth ? (
          <path
            key={index}
            d={outline}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn('fill-none', STROKE[colour])}
          />
        ) : (
          <path key={index} d={outline} className={FILL[colour]} />
        ),
      )}
    </svg>
  );
}
