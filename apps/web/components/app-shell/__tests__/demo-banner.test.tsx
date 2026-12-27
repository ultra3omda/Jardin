import { readFileSync } from 'node:fs';

import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { LOCALES, MESSAGES, renderInLocale } from '@/lib/test-utils/render-in-locale';
import type { AuthTenant, AuthUser } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { DEMO_SCHOOLS, DemoBanner } from '../demo-banner';

function signInTo(slug: string, userId = 'u1'): void {
  useAuthStore.getState().setSession({
    accessToken: 'token',
    user: { id: userId, role: 'TEACHER' } as AuthUser,
    tenant: { id: 't1', slug } as AuthTenant,
  });
}

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
  window.sessionStorage.clear();
});

const banner = () => screen.queryByRole('complementary');

describe('the banner of the demo', () => {
  it.each(LOCALES)('says in %s that others write there and that it is erased', (locale) => {
    signInTo('demo-maternelle');
    renderInLocale(<DemoBanner />, locale);

    const { notice, schoolLabel } = MESSAGES[locale].demo;
    expect(screen.getByRole('complementary', { name: schoolLabel })).toHaveTextContent(notice);
  });

  it('is in each school that is erased at night, and no other', () => {
    const source = readFileSync('../api/src/demo-login/demo-login.tenants.ts', 'utf8');
    const [, list] = /DEMO_SCHOOL_SLUGS = \[([^\]]+)\]/.exec(source) ?? [];

    expect(DEMO_SCHOOLS).toEqual(Array.from(list.matchAll(/'([a-z-]+)'/g), ([, slug]) => slug));
  });

  it.each(['ecole-les-oliviers', 'demolins', 'demo-lycee-avenir'])(
    'never tells the school %s that its data is erased',
    (slug) => {
      signInTo(slug);
      const { container } = renderInLocale(<DemoBanner />, 'fr');
      expect(container).toBeEmptyDOMElement();
    },
  );

  it('says it as something planned: nothing in it interrupts a screen reader', () => {
    signInTo('demo-ecole');
    renderInLocale(<DemoBanner />, 'fr');

    expect(within(banner()!).queryByRole('alert')).toBeNull();
    expect(banner()!.firstElementChild).toHaveClass('bg-info-soft', 'text-info');
  });

  it('is put away once read, and stays away from page to page in this tab', async () => {
    signInTo('demo-ecole');
    const page = renderInLocale(<DemoBanner />, 'fr');

    await userEvent.click(screen.getByRole('button', { name: MESSAGES.fr.demo.hideNotice }));
    expect(banner()).toBeNull();

    // The next page draws the frame anew: what was read is not said again.
    page.unmount();
    renderInLocale(<DemoBanner />, 'fr');
    expect(banner()).toBeNull();
  });

  it('comes back for the next person who signs in to the demo', async () => {
    signInTo('demo-ecole');
    const page = renderInLocale(<DemoBanner />, 'fr');
    await userEvent.click(screen.getByRole('button', { name: MESSAGES.fr.demo.hideNotice }));
    page.unmount();

    signInTo('demo-maternelle', 'u2');
    renderInLocale(<DemoBanner />, 'fr');

    expect(banner()).toHaveTextContent(MESSAGES.fr.demo.notice);
  });

  it('is not shown to the team of Klasso, who has no school', () => {
    const { container } = renderInLocale(<DemoBanner />, 'fr');
    expect(container).toBeEmptyDOMElement();
  });
});
