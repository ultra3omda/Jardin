import { DEFAULT_LOCALE, type Locale } from '@ecole-saas/shared';

import type { AccountMailTexts } from './account-mail-texts';
import { ar } from './ar';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';

const TEXTS: Record<Locale, AccountMailTexts> = { fr, en, ar, es };

export const accountMailTexts = (locale: Locale = DEFAULT_LOCALE): AccountMailTexts =>
  TEXTS[locale];
