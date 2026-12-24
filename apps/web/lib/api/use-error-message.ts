'use client';

import { useMessages } from 'next-intl';
import { useCallback } from 'react';

import { errorMessage, type ErrorTexts } from './error-message';

/** `errorMessage` in the language of the interface. */
export function useErrorMessage(): (error: unknown) => string {
  const { errors } = useMessages() as { errors: ErrorTexts };
  return useCallback((error: unknown) => errorMessage(error, errors), [errors]);
}
