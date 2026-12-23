import { cleanup, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  latinWords,
  LOCALES,
  MESSAGES,
  renderInLocale,
} from '@/components/landing/__tests__/render-in-locale';

import LegalLayout from './layout';
import PrivacyPage from './legal/privacy/page';

vi.mock('next-intl/server', () => ({ getRequestConfig: vi.fn(), setRequestLocale: vi.fn() }));
vi.mock('@/i18n/routing', () => ({ Link: (props: ComponentProps<'a'>) => <a {...props} /> }));

afterEach(cleanup);

const show = (locale: (typeof LOCALES)[number]) =>
  renderInLocale(
    <LegalLayout params={{ locale }}>
      <PrivacyPage params={{ locale }} />
    </LegalLayout>,
    locale,
  );

describe('legal pages', () => {
  it('announce the French text as French, whatever the language of the site', () => {
    const { container } = show('ar');

    const article = screen.getByRole('article');
    expect(article).toHaveAttribute('lang', 'fr');
    expect(article).toHaveAttribute('dir', 'ltr');
    expect(latinWords(container)).toEqual([]);
  });

  it.each(LOCALES)(
    'say that the text is in French to those who read another language (%s)',
    (locale) => {
      show(locale);

      const note = screen.queryByText(MESSAGES[locale].landing.footer.legalLinks.inFrench);
      if (locale === 'fr') expect(note).toBeNull();
      else expect(note).toBeInTheDocument();
    },
  );
});
