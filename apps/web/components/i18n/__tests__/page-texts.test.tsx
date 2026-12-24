import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { Component, type ReactElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Locale } from '@/i18n';
import { MESSAGES } from '@/lib/test-utils/in-locale';

import { AppTexts } from '../app-texts';
import { EVERYWHERE, pickTexts } from '../given-texts';
import { PageTexts } from '../page-texts';

vi.mock('next-intl/server', () => ({
  getMessages: async ({ locale }: { locale: Locale }) => MESSAGES[locale],
}));

/** The page around: it has the texts that every page has, and no others. */
function show(content: ReactNode, locale: Locale): void {
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={pickTexts(MESSAGES[locale], EVERYWHERE)}
      onError={(error) => {
        throw error;
      }}
    >
      {content}
    </NextIntlClientProvider>,
  );
}

function Menu(): ReactElement {
  const t = useTranslations('landing.nav');
  const tCommon = useTranslations('common');
  return <nav aria-label={t('label')}>{tCommon('retry')}</nav>;
}

afterEach(cleanup);

describe('the texts of a public page', () => {
  it('come with the page, on top of those that every page has', async () => {
    show(await PageTexts({ locale: 'es', domains: ['landing'], children: <Menu /> }), 'es');

    const menu = screen.getByRole('navigation', { name: MESSAGES.es.landing.nav.label });
    expect(menu).toHaveTextContent(MESSAGES.es.common.retry);
  });

  it('do not bring along those of the other pages', () => {
    expect(Object.keys(pickTexts(MESSAGES.fr, ['landing']))).toEqual(['landing']);
  });
});

describe('the texts of the back-office', () => {
  it('are fetched for the language of the page, behind a loader', async () => {
    show(
      <AppTexts loader={<p>Un instant</p>}>
        <Menu />
      </AppTexts>,
      'ar',
    );

    expect(screen.getByText('Un instant')).toBeInTheDocument();
    const menu = await screen.findByRole('navigation', { name: MESSAGES.ar.landing.nav.label });
    expect(menu).toHaveTextContent(MESSAGES.ar.common.retry);
  });

  it('that cannot be fetched are a crash of the page, which says what to do', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.doMock('@/messages/en/index', () => {
      throw new Error('No network');
    });

    show(
      <Boundary>
        <AppTexts loader={<p>One moment</p>}>
          <Menu />
        </AppTexts>
      </Boundary>,
      'en',
    );

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <p role="alert">Crash</p> : this.props.children;
  }
}
