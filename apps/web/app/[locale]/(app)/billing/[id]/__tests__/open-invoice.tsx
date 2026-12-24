import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Toaster } from '@/components/ui/toaster';
import { invoice } from '@/lib/api/__tests__/fake-invoices';
import { fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToastStore } from '@/lib/ui/use-toast';

import InvoicePage from '../page';

export const ONE = '/api/billing/invoices/inv-1';

interface Sent {
  method: string;
  path: string;
  body?: unknown;
}

/** The director of a school of Tunis, with nothing said yet. */
export function signDirectorIn(): void {
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
  useToastStore.getState().clear();
}

/**
 * Opens the page of an invoice. A write answers `then`, which is also what the page reads
 * afterwards. Returns the writes.
 */
export function open(first: unknown = invoice(), then: unknown = first): Sent[] {
  const sent: Sent[] = [];
  const answer = (url: URL, init?: RequestInit) => {
    const { method = 'GET', body } = init ?? {};
    if (method !== 'GET') {
      sent.push({ method, path: url.pathname, body: body && JSON.parse(String(body)) });
    }
    return sent.length === 0 ? first : then;
  };
  fakeSchoolApi({ [ONE]: answer, [`${ONE}/payments/pay-1/reversal`]: answer });
  renderScreen(
    <>
      <InvoicePage params={{ id: 'inv-1' }} />
      <Toaster />
    </>,
  );
  return sent;
}

export const title = () => screen.findByRole('heading', { level: 1, name: 'Facture 2026-000123' });
export const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
export const inWindow = () => within(screen.getByRole('dialog'));
