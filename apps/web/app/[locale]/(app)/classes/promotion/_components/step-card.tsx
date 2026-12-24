'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';

const STEPS = ['years', 'mapping', 'review'] as const;

/** Where the direction is: `current` counts from 0. */
export function Stepper({ current }: { current: number }) {
  const t = useTranslations('promotion');
  return (
    <ol className="flex flex-wrap gap-x-6 gap-y-2" aria-label={t('steps')}>
      {STEPS.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? 'step' : undefined}
          className={index === current ? 'text-sm font-semibold' : 'text-sm text-muted-foreground'}
        >
          {index + 1}. {t(`step.${step}`)}
        </li>
      ))}
    </ol>
  );
}

interface CardProps {
  title: string;
  /** The button that led here is gone: the focus goes to the title. */
  takesFocus: boolean;
  children: ReactNode;
}

export function Card({ title, takesFocus, children }: CardProps) {
  const id = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takesFocus) titleRef.current?.focus();
  }, [takesFocus]);

  return (
    <section aria-labelledby={id} className="space-y-4 rounded-xl border bg-card p-5">
      <h2 id={id} ref={titleRef} tabIndex={-1} className="text-lg font-semibold outline-none">
        {title}
      </h2>
      {children}
    </section>
  );
}

interface StepCardProps extends CardProps {
  onBack?: () => void;
  next: { label: string; onClick: () => void; disabled?: boolean };
  /** Why the last attempt to go on failed. */
  error?: string;
}

export function StepCard({ onBack, next, error, children, ...card }: StepCardProps) {
  const t = useTranslations('common');
  return (
    <Card {...card}>
      {children}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-between gap-2">
        {onBack ? (
          <Button type="button" variant="outline" onClick={onBack}>
            {t('back')}
          </Button>
        ) : (
          <span />
        )}
        <Button type="button" onClick={next.onClick} disabled={next.disabled}>
          {next.label}
        </Button>
      </div>
    </Card>
  );
}
