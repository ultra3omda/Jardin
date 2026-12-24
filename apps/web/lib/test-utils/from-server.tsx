import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';

/** What a component says when it needs something that the server does not know. */
export const ONLY_IN_BROWSER = 'Only the browser knows it';

/**
 * Puts a page on the screen as it reaches the browser: built by the server, and still without
 * React, which `takeOver` starts.
 */
export function receive(ui: ReactElement): { takeOver: () => void } {
  const page = document.body.appendChild(document.createElement('div'));
  // React finds a window here and warns that the effects made for one do nothing on a server.
  const warnings = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  page.innerHTML = renderToString(ui);
  warnings.mockRestore();

  const onRecoverableError = (error: unknown) => {
    if ((error as Error).message !== ONLY_IN_BROWSER) throw error;
  };
  return {
    takeOver: () => void render(ui, { container: page, hydrate: true, onRecoverableError }),
  };
}
