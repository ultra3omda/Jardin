import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DailyLog } from '@/lib/api/journal';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { browserThatDraws } from '@/lib/test-utils/browser-that-draws';
import { inLocale } from '@/lib/test-utils/in-locale';

import { DailyLogForm } from '../daily-log-form';

describe('DailyLogForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    useAuthStore.setState({ accessToken: null });
  });

  it('announces that the photo could not be sent', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ accessToken: 'token' });
    browserThatDraws();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DailyLogForm pending={false} onSubmit={vi.fn()} onCancel={vi.fn()} />
      </QueryClientProvider>,
    );

    await user.upload(
      screen.getByLabelText('Photo du jour'),
      new File(['x'], 'jour.png', { type: 'image/png' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Connexion au serveur impossible.');
  });

  it('shows the usual answers in the language of the page, and stores the same for everybody', async () => {
    const entry = {
      id: 'e1',
      studentId: 's1',
      date: '2026-10-15',
      meals: 'Tout mangé',
      nap: '1 h',
    };
    const send = vi.fn();
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        {inLocale(
          <DailyLogForm
            entry={entry as DailyLog}
            pending={false}
            onSubmit={send}
            onCancel={vi.fn()}
          />,
          'ar',
        )}
      </QueryClientProvider>,
    );
    expect(screen.getByLabelText('الأكل')).toHaveValue('أكل كل شيء');

    await user.clear(screen.getByLabelText('القيلولة'));
    await user.type(screen.getByLabelText('القيلولة'), 'ساعتان');
    await user.click(screen.getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send.mock.calls[0]?.[0]).toMatchObject({ entryId: 'e1', changes: { nap: '2 h' } });
  });
});
