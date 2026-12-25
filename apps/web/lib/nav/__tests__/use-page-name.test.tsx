import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { Locale } from '@/i18n';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePageName } from '@/lib/nav/use-page-name';
import { inLocale } from '@/lib/test-utils/in-locale';

const page = vi.hoisted(() => ({ pathname: '/fr/dashboard' }));
vi.mock('next/navigation', () => ({ usePathname: () => page.pathname }));

function nameOf(pathname: string, locale: Locale = 'fr') {
  page.pathname = pathname;
  const { result } = renderHook(() => usePageName(), {
    wrapper: ({ children }) => inLocale(<>{children}</>, locale),
  });
  return result.current;
}

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({ tenant: { id: 't1', type: 'PRIMARY_SCHOOL' } as AuthTenant });
});
afterEach(closeSchool);

it('names the page as the menu does, in the language of the page', () => {
  expect(nameOf('/fr/canteen/dishes')).toBe('Plats de la cantine');
  expect(nameOf('/en/canteen/dishes', 'en')).toBe('Canteen dishes');
});

it('names the pages that no menu shows', () => {
  expect(nameOf('/fr/notifications')).toBe('Notifications');
  expect(nameOf('/ar/notifications', 'ar')).toBe('الإشعارات');
  expect(nameOf('/fr/children/cm3x8')).toBe('Mes enfants');
});

it('has no name for an address it does not know', () => {
  expect(nameOf('/fr/nowhere')).toBeUndefined();
});
