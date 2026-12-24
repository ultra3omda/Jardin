'use client';

import { useLocale } from 'next-intl';
import { useMemo } from 'react';

import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import type { Words } from './describe-trace';

/** What it takes to say a trace in words, for the reader of the page. */
export function useWords(): Words {
  const t = useSchoolTexts('activityJournal');
  const formats = useFormats();
  const locale = useLocale();
  return useMemo(() => ({ names: {}, t, formats, locale }), [t, formats, locale]);
}
