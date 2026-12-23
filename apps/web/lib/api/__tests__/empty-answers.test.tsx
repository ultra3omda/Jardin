/**
 * The API answers 200 with an EMPTY body when a handler returns nothing. Read
 * as JSON, that answer is an error: the till could never be opened, no activity
 * report could be written, and deletions announced a failure after succeeding.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CashRegisterClient } from '@/app/[locale]/(app)/caisse/cash-register-client';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { useActivityReport } from '../activity-reports';
import { deleteCalendarEvent } from '../calendar';
import { deleteDish } from '../canteen-reservation';
import { deleteExpense, deleteSupplier } from '../cash-register';
import { deleteFeeType } from '../fees';
import { deleteObservation } from '../observations';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('', { status: 200 })),
  );
  useAuthStore.setState({ accessToken: 'tok', isHydrated: true });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useAuthStore.getState().clear();
});

describe('an empty 200 answer', () => {
  it('means that no till is open, and offers to open one', async () => {
    render(<CashRegisterClient />, { wrapper });

    expect(await screen.findByRole('button', { name: 'Ouvrir la caisse' })).toBeInTheDocument();
  });

  it('means that the activity has no report yet', async () => {
    const { result } = renderHook(() => useActivityReport('activity-1'), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current).toMatchObject({ data: null, isError: false });
  });

  it.each([
    ['an expense', deleteExpense],
    ['a supplier', deleteSupplier],
    ['a fee type', deleteFeeType],
    ['a dish', deleteDish],
    ['a calendar event', deleteCalendarEvent],
    ['an observation', deleteObservation],
  ])('means that %s was deleted', async (_label, remove) => {
    await expect(remove('tok', 'id-1')).resolves.toBeNull();
  });
});
