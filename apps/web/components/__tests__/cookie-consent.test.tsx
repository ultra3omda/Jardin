import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { receive } from '@/lib/test-utils/from-server';
import { inLocale } from '@/lib/test-utils/in-locale';

import { CookieConsent } from '../CookieConsent';

vi.mock('@/i18n/routing', () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const READ = ['ecole-saas-cookie-ack', '1'] as const;
const notice = () => screen.queryByRole('region', { name: 'Cookies' });

/** A browser runs the scripts of a page as it reads it, but not those that a test puts in place. */
function runItsScripts(): void {
  for (const script of document.querySelectorAll('script')) {
    const running = document.createElement('script');
    running.textContent = script.textContent;
    script.replaceWith(running);
  }
}

beforeEach(() => window.localStorage.clear());

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('the notice about cookies', () => {
  it('comes with the page, rather than on top of it once it is being read', () => {
    const { takeOver } = receive(inLocale(<CookieConsent />, 'fr'));
    runItsScripts();
    expect(notice()).toBeVisible();

    takeOver();

    expect(notice()).toBeVisible();
  });

  it('is never drawn for whoever has read it', () => {
    window.localStorage.setItem(...READ);
    const { takeOver } = receive(inLocale(<CookieConsent />, 'fr'));
    runItsScripts();
    expect(notice()).toBeNull();

    takeOver();

    expect(document.body).not.toHaveTextContent('cookies');
  });

  it('goes away when it is read, and stays away on the next page', async () => {
    const { unmount } = render(<CookieConsent />);

    await userEvent.click(screen.getByRole('button', { name: "J'ai compris" }));

    expect(notice()).toBeNull();
    unmount();
    render(<CookieConsent />);
    expect(notice()).toBeNull();
  });

  it('goes away in the other tabs too', () => {
    render(<CookieConsent />);

    act(() => {
      window.localStorage.setItem(...READ);
      window.dispatchEvent(new StorageEvent('storage'));
    });

    expect(notice()).toBeNull();
  });

  it('is not shown by a browser that could not remember it was read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage is blocked', 'SecurityError');
    });
    receive(inLocale(<CookieConsent />, 'fr')).takeOver();

    expect(notice()).toBeNull();
  });
});
