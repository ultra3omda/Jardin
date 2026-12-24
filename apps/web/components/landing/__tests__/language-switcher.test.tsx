import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it, vi } from 'vitest';

import { EVERYWHERE, pickTexts } from '@/components/i18n/given-texts';
import { LOCALES, MESSAGES } from '@/lib/test-utils/in-locale';

import { LanguageSwitcher } from '../language-switcher';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

// The home page shows it, and so do the pages around the sign-in, which bring other texts along.
it.each(LOCALES)('has its name in %s on a page that brings no text of its own', (locale) => {
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={pickTexts(MESSAGES[locale], EVERYWHERE)}
      onError={(error) => {
        throw error;
      }}
    >
      <LanguageSwitcher />
    </NextIntlClientProvider>,
  );

  const languages = screen.getByRole('group', { name: MESSAGES[locale].common.siteLanguage });
  expect(within(languages).getAllByRole('link')).toHaveLength(LOCALES.length);
});
