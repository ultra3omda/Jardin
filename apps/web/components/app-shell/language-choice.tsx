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

/** The language of the account, for the pages on every device and for the e-mails. */
export function LanguageChoice() {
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
      className="flex items-center gap-1 px-4 text-muted-foreground"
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
            'min-h-11 min-w-11 rounded-full px-2 text-sm hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-progress',
            language === pageLanguage && 'bg-sunken font-semibold text-foreground',
          )}
        >
          {LANGUAGES[language].short}
        </button>
      ))}
    </div>
  );
}
