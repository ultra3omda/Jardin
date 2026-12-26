import type { UsualMeal, UsualNap } from '@ecole-saas/shared';

import { cn } from '@/lib/utils';

/** A meal is read in quarters of a plate. */
export const MEAL_SEGMENTS = 4;

/** How many quarters each usual answer fills. */
export const MEAL_PORTIONS: Record<UsualMeal, number> = {
  'Tout mangé': 4,
  'La moitié': 2,
  'Un peu': 1,
  "N'a pas mangé": 0,
};

/** How many half hours each usual answer lasts; the longest one fills the bar. */
export const NAP_HALF_HOURS: Record<UsualNap, number> = {
  "N'a pas dormi": 0,
  '30 min': 1,
  '1 h': 2,
  '1 h 30': 3,
  '2 h': 4,
  'Plus de 2 h': 5,
};

/** The width of the bar for each number of half hours, out of five. */
const NAP_WIDTHS = ['w-0', 'w-1/5', 'w-2/5', 'w-3/5', 'w-4/5', 'w-full'] as const;

interface MeasureProps {
  /** What it shows, in words, for those who do not see it. */
  name: string;
}

/**
 * How much of a meal was eaten, in four segments. A quantity, not a judgement: it is drawn in
 * the grey of what needs no follow-up, never in red (design-system/klasso/MASTER.md § 4.3).
 */
export function MealGauge({ filled, name }: MeasureProps & { filled: number }) {
  return (
    <span role="img" aria-label={name} className="flex gap-1">
      {Array.from({ length: MEAL_SEGMENTS }, (_, index) => {
        const isFilled = index < filled;
        return (
          <span
            key={index}
            data-filled={isFilled}
            className={cn(
              'h-2 w-8 rounded-full',
              isFilled ? 'bg-neutral-dot' : 'border border-hairline bg-sunken',
            )}
          />
        );
      })}
    </span>
  );
}

/** How long a nap lasted, as a bar that the longest usual nap fills, in the colour of rest. */
export function NapBar({ halfHours, name }: MeasureProps & { halfHours: number }) {
  return (
    <span
      role="img"
      aria-label={name}
      data-half-hours={halfHours}
      className="block h-2 w-full max-w-[9.75rem] overflow-hidden rounded-full border border-hairline bg-sunken"
    >
      <span className={cn('block h-full rounded-full bg-rest-dot', NAP_WIDTHS[halfHours])} />
    </span>
  );
}
