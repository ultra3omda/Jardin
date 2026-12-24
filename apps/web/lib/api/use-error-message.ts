'use client';

import type { Locale } from '@ecole-saas/shared';
import { useLocale, useMessages } from 'next-intl';
import { useCallback } from 'react';

import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';

import { errorMessage, type ErrorTexts } from './error-message';

/** `errorMessage` in the language of the interface, and in the words of the school. */
export function useErrorMessage(): (error: unknown) => string {
  const { errors } = useMessages() as { errors: ErrorTexts };
  const language = useLocale() as Locale;
  const isNursery = useIsKindergarten();
  return useCallback(
    (error: unknown) => errorMessage(error, errors, language, isNursery),
    [errors, language, isNursery],
  );
}
