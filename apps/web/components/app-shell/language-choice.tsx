'use client';

import { Globe } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { locales, type Locale } from '@/i18n';
import { useSaveProfile } from '@/lib/api/profile';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { LANGUAGES } from '@/lib/i18n/languages';
import { leaveOnceAgreed } from '@/lib/ui/unsaved-work';
import { useToast } from '@/lib/ui/use-toast';
import { cn } from '@/lib/utils';

import { FOCUS_ON_NIGHT } from './on-night';

/** What the choice looks like on the night surface of the menu, and on the card of the person. */
const LOOKS = {
  night: {
    group: 'px-3 text-on-night-muted',
    language: cn('hover:text-on-night', FOCUS_ON_NIGHT),
    chosen: 'bg-night-active font-semibold text-on-night',
  },
  card: {
    group: 'px-4 text-muted-foreground',
    language:
      'hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
    chosen: 'bg-sunken font-semibold text-foreground',
  },
} as const;

interface Props {
  surface?: keyof typeof LOOKS;
}

/** The language of the account, for the pages on every device and for the e-mails. */
export function LanguageChoice({ surface = 'night' }: Props) {
  const look = LOOKS[surface];
  const t = useTranslations('shell');
  const pageLanguage = useLocale();
  const accountLanguage = useAuthStore((s) => s.user?.locale);
  const save = useSaveProfile();
  const toast = useToast();
  const errorMessage = useErrorMessage();

  function choose(language: Locale) {
    // The page of the language on screen stays; another one opens in its place.
    if (language !== pageLanguage) leaveOnceAgreed(() => void change(language));
    else if (language !== accountLanguage) void change(language);
  }

  async function change(language: Locale) {
    try {
      await save.mutateAsync({ locale: language });
    } catch (error) {
      toast.error(t('languageNotChanged', { reason: errorMessage(error) }));
    }
  }

  return (
    <div
      role="group"
      aria-label={t('language')}
      className={cn('flex items-center gap-1', look.group)}
    >
      <Globe className="me-1 h-5 w-5 shrink-0" aria-hidden="true" />
      {locales.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-label={LANGUAGES[language].name}
          aria-current={language === pageLanguage ? 'true' : undefined}
          disabled={save.isPending}
          onClick={() => choose(language)}
          className={cn(
            'min-h-11 min-w-11 rounded-md px-2 text-sm disabled:cursor-progress',
            look.language,
            language === pageLanguage && look.chosen,
          )}
        >
          {LANGUAGES[language].short}
        </button>
      ))}
    </div>
  );
}
