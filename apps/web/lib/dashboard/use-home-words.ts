'use client';

import { useTranslations } from 'next-intl';

import type { TextsOf } from '@/lib/i18n/texts-of';
import { useFormats, type Formats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** What it takes to say the figures of a school in words, for the reader of the page. */
export interface HomeWords {
  t: TextsOf<'home'>;
  /** Whether somebody is there: « Présent ». */
  status: TextsOf<'rollCall.status'>;
  formats: Formats;
}

export function useHomeWords(): HomeWords {
  const t = useSchoolTexts('home');
  const status = useTranslations('rollCall.status');
  const formats = useFormats();
  return { t, status, formats };
}
