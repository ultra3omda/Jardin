import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PageHeader } from '@/components/ui/page-header';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { frenchTab } from '@/lib/api/__tests__/fake-school-routes';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { SignedPage } from '../signed-page';

const page = vi.hoisted(() => ({ pathname: '/fr/billing' }));
vi.mock('next/navigation', () => ({ usePathname: () => page.pathname }));

const signOfTitle = (title: string) => {
  const { unmount } = render(
    <SignedPage>
      <PageHeader title={title} />
    </SignedPage>,
    { wrapper: frenchTab() },
  );
  const heading = screen.getByRole('heading', { level: 1, name: title });
  const sign = heading.parentElement?.querySelector('svg')?.innerHTML;
  unmount();
  return sign;
};

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({
    tenant: { id: 't1', name: 'École du Lac', slug: 'lac', type: 'PRIMARY_SCHOOL' } as AuthTenant,
  });
});
afterEach(closeSchool);

it('gives the title of a page the sign of its domain on the menu', () => {
  page.pathname = '/fr/billing';
  const invoices = signOfTitle('Factures');
  page.pathname = '/fr/caisse';
  const till = signOfTitle('Caisse du jour');
  page.pathname = '/fr/students';
  const pupils = signOfTitle('Élèves');

  expect(invoices).toBeTruthy();
  expect(till).toBe(invoices);
  expect(pupils).toBeTruthy();
  expect(pupils).not.toBe(invoices);
});

it('leaves the title alone on a page that is in no domain', () => {
  page.pathname = '/fr/nowhere';
  expect(signOfTitle('Ailleurs')).toBeUndefined();
});
