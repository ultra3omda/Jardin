'use client';

import { useTranslations } from 'next-intl';

import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

/** Says in words whether the money was all there: a colour alone would not be read by everybody. */
export function TillGap({ variance, className }: { variance: number | null; className?: string }) {
  const t = useTranslations('caisse');
  const { money } = useFormats();
  const gap =
    variance === null
      ? t('unknown')
      : variance === 0
        ? t('balanced')
        : t(variance > 0 ? 'over' : 'short', { amount: money(Math.abs(variance)) });
  return (
    <span
      className={cn('font-medium tabular-nums', Boolean(variance) && 'text-destructive', className)}
    >
      {gap}
    </span>
  );
}
