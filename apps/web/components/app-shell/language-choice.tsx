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
    <div role="group" aria-label={t('language')} className="flex items-center gap-1 px-2">
      <Globe className="me-1.5 h-4 w-4 shrink-0" aria-hidden="true" />
      {locales.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-label={LANGUAGES[language].name}
          aria-current={language === pageLanguage ? 'true' : undefined}
          disabled={save.isPending}
          onClick={() => choose(language)}
          className={`min-h-8 min-w-8 rounded-md px-2 text-xs ${
            language === pageLanguage ? 'bg-white/10 text-white' : 'hover:text-white'
          }`}
        >
          {LANGUAGES[language].short}
        </button>
      ))}
    </div>
  );
}
