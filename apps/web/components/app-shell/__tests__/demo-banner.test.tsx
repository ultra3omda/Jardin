import { readFileSync } from 'node:fs';

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LOCALES, MESSAGES, renderInLocale } from '@/components/landing/__tests__/render-in-locale';
import type { AuthTenant, AuthUser } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { DEMO_SCHOOLS, DemoBanner } from '../demo-banner';

function signInTo(slug: string): void {
  useAuthStore.getState().setSession({
    accessToken: 'token',
    user: { id: 'u1', role: 'TEACHER' } as AuthUser,
    tenant: { id: 't1', slug } as AuthTenant,
  });
}

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
});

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

  it('is not shown to the team of Klasso, who has no school', () => {
    const { container } = renderInLocale(<DemoBanner />, 'fr');
    expect(container).toBeEmptyDOMElement();
  });
});
