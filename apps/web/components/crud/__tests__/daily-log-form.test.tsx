import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';

import { DailyLogForm } from '../daily-log-form';

describe('DailyLogForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useAuthStore.setState({ accessToken: null });
  });

  it('announces that the photo could not be sent', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ accessToken: 'token' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DailyLogForm submitLabel="Créer" pending={false} onSubmit={vi.fn()} onCancel={vi.fn()} />
      </QueryClientProvider>,
    );

    await user.upload(
      screen.getByLabelText('Photo du jour'),
      new File(['x'], 'jour.png', { type: 'image/png' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Connexion au serveur impossible.',
    );
  });
});
