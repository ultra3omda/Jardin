'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

interface Props {
  /** What the steps lead to, for screen readers: « Étapes du passage ». */
  label: string;
  /** The name of each step, in order. */
  steps: readonly string[];
  /** The step on the screen, counted from 0. */
  current: number;
}

/**
 * Where somebody is in a task done one step at a time (design-system/klasso/pages/premiers-pas.md):
 * « Étape 2 sur 3 » in full, and a bar that fills as the steps go by.
 */
export function Steps({ label, steps, current }: Props) {
  const t = useTranslations('common');
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold tabular-nums text-foreground">
        {t('stepOf', { step: current + 1, total: steps.length })}
      </p>
      <ol aria-label={label} className="grid auto-cols-fr grid-flow-col gap-2">
        {steps.map((step, index) => (
          <li
            key={step}
            aria-current={index === current ? 'step' : undefined}
            className={cn(
              'space-y-1.5 text-sm',
              index === current ? 'font-semibold text-foreground' : 'text-muted-foreground',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'block h-1.5 rounded-full',
                index <= current ? 'bg-primary' : 'bg-hairline',
              )}
            />
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}
