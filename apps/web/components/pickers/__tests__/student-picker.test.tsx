import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';

import { StudentPicker } from '../student-picker';

function renderPicker() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <label htmlFor="student">Élève</label>
      <StudentPicker id="student" value="" onChange={() => {}} aria-describedby="help" />
      <p id="help">L&apos;enfant concerné.</p>
    </QueryClientProvider>,
  );
  return screen.getByRole('combobox', { name: 'Élève' });
}

describe('StudentPicker', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useAuthStore.setState({ accessToken: null });
  });

  it('is a labelled combobox that asks for two letters before it searches', async () => {
    const user = userEvent.setup();
    const picker = renderPicker();
    expect(picker).toHaveAccessibleDescription("L'enfant concerné.");
    expect(picker).toHaveTextContent('Rechercher un élève…');

    await user.click(picker);
    expect(screen.getByRole('combobox', { name: 'Rechercher un élève' })).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Saisissez au moins 2 caractères.');
  });

  it('says that the search failed, not that the pupil does not exist', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ accessToken: 'token' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await user.click(renderPicker());
    await user.keyboard('ya');

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('La recherche a échoué. Réessayez.'),
    );
  });
});
