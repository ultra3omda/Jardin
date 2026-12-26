/** What a fee takes with it may change at any time: it is read anew, however fresh it is. */
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it } from 'vitest';

import { useFeeInvoices } from '../fee-invoices';
import { queryClient } from '../query-client';
import { closeSchool, fakeSchoolApi, signIn } from './fake-school-api';

// With the settings of the back-office, which keep what they read for a while.
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

afterEach(() => {
  closeSchool();
  queryClient.clear();
  focusManager.setFocused(undefined);
});

async function openWindow() {
  const window = renderHook(() => useFeeInvoices('a1', { enabled: true }), { wrapper });
  const atFirst = window.result.current.data;
  await waitFor(() => expect(window.result.current.data).toBeDefined());
  return { ...window, atFirst };
}

it('is read again each time the window opens, without showing what was read before', async () => {
  signIn('SCHOOL_ADMIN');
  const requested = fakeSchoolApi({
    '/api/billing/fee-assignments/a1/invoices': () => ({ invoices: [] }),
  });
  const first = await openWindow();
  first.unmount();
  await waitFor(() => expect(queryClient.getQueryCache().getAll()).toEqual([]));

  const second = await openWindow();

  expect(second.atFirst).toBeUndefined();
  expect(requested).toHaveLength(2);
});

it('is read again when the person comes back from another tab', async () => {
  signIn('SCHOOL_ADMIN');
  const requested = fakeSchoolApi({
    '/api/billing/fee-assignments/a1/invoices': () => ({ invoices: [] }),
  });
  await openWindow();

  act(() => focusManager.setFocused(false));
  act(() => focusManager.setFocused(true));

  await waitFor(() => expect(requested).toHaveLength(2));
});
