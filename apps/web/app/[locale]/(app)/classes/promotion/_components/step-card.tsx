'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, type ReactNode } from 'react';

import { Steps } from '@/components/crud/steps';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';

const STEPS = ['years', 'mapping', 'review'] as const;

/** Where the direction is: `current` counts from 0. */
export function Stepper({ current }: { current: number }) {
  const t = useTranslations('promotion');
  return (
    <Steps label={t('steps')} steps={STEPS.map((step) => t(`step.${step}`))} current={current} />
  );
}

interface CardProps {
  title: string;
  /** The button that led here is gone: the focus goes to the title. */
  takesFocus: boolean;
  children: ReactNode;
}

/** One step, alone on the screen. */
export function Card({ title, takesFocus, children }: CardProps) {
  const id = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takesFocus) titleRef.current?.focus();
  }, [takesFocus]);

  return (
    <Surface asChild className="space-y-4">
      <section aria-labelledby={id}>
        <h2
          id={id}
          ref={titleRef}
          tabIndex={-1}
          className="text-lg font-semibold leading-[1.625rem] text-foreground outline-none"
        >
          {title}
        </h2>
        {children}
      </section>
    </Surface>
  );
}

interface StepCardProps extends CardProps {
  onBack?: () => void;
  /** `isRunning` while the step waits for the server: the button keeps its name. */
  next: { label: string; onClick: () => void; disabled?: boolean; isRunning?: boolean };
  /** Why the last attempt to go on failed. */
  error?: string;
}

/** A step with the way back, quiet, and the one filled button that goes on. */
export function StepCard({ onBack, next, error, children, ...card }: StepCardProps) {
  const t = useTranslations('common');
  return (
    <Card {...card}>
      {children}
      {error && <Notice role="negative">{error}</Notice>}
      <div className="flex flex-wrap justify-between gap-2 border-t border-hairline pt-4">
        {onBack ? (
          <Button type="button" variant="ghost" onClick={onBack}>
            {t('back')}
          </Button>
        ) : (
          <span />
        )}
        <Button
          type="button"
          onClick={next.onClick}
          disabled={next.disabled}
          loading={next.isRunning}
        >
          {next.label}
        </Button>
      </div>
    </Card>
  );
}
