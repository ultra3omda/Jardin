'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';

export interface ErrorRetryProps {
  message?: string;
  onRetry: () => void;
}

export function ErrorRetry({ message, onRetry }: ErrorRetryProps) {
  const t = useTranslations('common');
  return (
    <Notice
      role="negative"
      action={
        <Button type="button" variant="outline" onClick={onRetry}>
          {t('retry')}
        </Button>
      }
    >
      {message ?? t('notLoaded')}
    </Notice>
  );
}
