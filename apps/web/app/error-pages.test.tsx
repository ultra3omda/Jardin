import * as Sentry from '@sentry/nextjs';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ComponentProps, ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { queryClient } from '@/lib/api/query-client';
import ar from '@/messages/ar/index';
import fr from '@/messages/fr/index';

import BackOfficeError from './[locale]/(app)/error';
import SiteError from './[locale]/error';
import LocalizedNotFound from './[locale]/not-found';

let path = '/students';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));
vi.mock('@/i18n/routing', () => ({
  usePathname: () => path,
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
}));

const CRASH = new TypeError("Cannot read properties of null (reading 'name')");

function show(page: ReactElement, locale: 'fr' | 'ar' = 'fr'): void {
  render(
    <NextIntlClientProvider locale={locale} messages={locale === 'fr' ? fr : ar}>
      {page}
    </NextIntlClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  path = '/students';
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('a page that crashes', () => {
  it.each([
    ['in the back-office', <BackOfficeError key="app" error={CRASH} reset={vi.fn()} />],
    ['elsewhere on the site', <SiteError key="site" error={CRASH} />],
  ])('is reported, and says what to do without the technical message (%s)', (_, page) => {
    show(page);

    expect(screen.getByRole('alert')).toHaveTextContent("Cette page n'a pas pu s'afficher");
    expect(document.body).not.toHaveTextContent('Cannot read properties');
    expect(vi.mocked(Sentry.captureException).mock.calls).toEqual([[CRASH]]);
  });

  it('can be tried again in the back-office, from fresh answers of the server', async () => {
    const reset = vi.fn();
    queryClient.setQueryData(['students'], [null]);
    show(<BackOfficeError error={CRASH} reset={reset} />);

    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(reset).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(['students'])).toBeUndefined();
  });

  it('leads to the dashboard, unless the dashboard itself crashed', () => {
    show(<BackOfficeError error={CRASH} reset={vi.fn()} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/dashboard');
    cleanup();

    path = '/dashboard';
    show(<BackOfficeError error={CRASH} reset={vi.fn()} />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('is reloaded when one of its files is missing, since trying again asks for the same', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    const missingFile = Object.assign(new Error('Loading chunk 42 failed.'), {
      name: 'ChunkLoadError',
    });
    show(<BackOfficeError error={missingFile} reset={vi.fn()} />);

    expect(screen.getByRole('alert')).toHaveTextContent(/mis à jour, ou la connexion/);
    await userEvent.click(screen.getByRole('button', { name: 'Recharger la page' }));

    expect(reload).toHaveBeenCalledOnce();
  });

  it('leads back to the home page in the language of the visitor', () => {
    show(<SiteError error={CRASH} />, 'ar');

    expect(screen.getByRole('link', { name: ar.errors.page.home })).toHaveAttribute('href', '/ar');
  });
});

describe('an address that leads nowhere', () => {
  it('says so in the language of the visitor, with ways out', () => {
    show(<LocalizedNotFound />, 'ar');

    expect(screen.getByRole('heading', { name: ar.errors.page.notFoundTitle })).toBeVisible();
    expect(screen.getByRole('link', { name: ar.errors.page.home })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: ar.errors.page.dashboard })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });
});
