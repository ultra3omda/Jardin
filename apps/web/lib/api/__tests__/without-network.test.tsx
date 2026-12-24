import { onlineManager, QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { queryClient } from '../query-client';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
const unreachable = () => Promise.reject(new TypeError('Failed to fetch'));

afterEach(() => {
  queryClient.clear();
  onlineManager.setOnline(true);
});

describe('Without a network', () => {
  it('says at once that nothing was saved, instead of waiting in silence', async () => {
    onlineManager.setOnline(false);
    const { result } = renderHook(() => useMutation({ mutationFn: unreachable }), { wrapper });

    act(() => result.current.mutate());

    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('says that a page is missing, and reads it as soon as the network is back', async () => {
    let read: () => Promise<string> = unreachable;
    onlineManager.setOnline(false);
    const page = { queryKey: ['a page'], queryFn: () => read(), retryDelay: 0 };
    const { result } = renderHook(() => useQuery(page), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));

    read = () => Promise.resolve('the page');
    act(() => onlineManager.setOnline(true));

    await waitFor(() => expect(result.current.data).toBe('the page'));
  });
});
