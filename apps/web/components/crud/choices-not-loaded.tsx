'use client';

import { useTranslations } from 'next-intl';

export interface ChoicesNotLoadedProps {
  message: string;
  onRetry: () => void;
}

/** Under a list of choices that could not be loaded: without it, it would only look empty. */
export function ChoicesNotLoaded({ message, onRetry }: ChoicesNotLoadedProps) {
  const t = useTranslations('common');
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}{' '}
      <button
        type="button"
        onClick={onRetry}
        className="rounded font-medium underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t('retry')}
      </button>
    </p>
  );
}
