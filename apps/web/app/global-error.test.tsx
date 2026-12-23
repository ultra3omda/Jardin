import * as Sentry from '@sentry/nextjs';
import { act, within } from '@testing-library/react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import ar from '@/messages/ar/index';

import GlobalError from './global-error';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

it('stands alone when the layout itself crashes: reported, in the language of the address', () => {
  const crash = new Error('No QueryClient set');
  window.history.replaceState(null, '', '/ar/students');

  // It replaces the whole document, which `render()` cannot do.
  act(() => createRoot(document).render(<GlobalError error={crash} />));

  const page = within(document.documentElement);
  expect(document.documentElement).toHaveAttribute('lang', 'ar');
  expect(document.documentElement).toHaveAttribute('dir', 'rtl');
  expect(page.getByRole('heading', { name: ar.errors.page.crashTitle })).toBeInTheDocument();
  expect(page.getByRole('button', { name: ar.errors.page.reload })).toBeInTheDocument();
  expect(page.getByRole('link', { name: ar.errors.page.home })).toHaveAttribute('href', '/ar');
  expect(vi.mocked(Sentry.captureException).mock.calls).toEqual([[crash]]);
});
