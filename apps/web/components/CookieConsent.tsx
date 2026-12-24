'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useState, useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { useIsReady } from '@/lib/ui/use-is-ready';

const STORAGE_KEY = 'ecole-saas-cookie-ack';
const READ = '1';

/**
 * Hides the notice from whoever has read it before the browser draws it: the page is the same for
 * everybody, and only the browser knows. `hasRead` says the same once React runs.
 */
const HIDE_ONCE_READ = `(function (notice) {
  try { if (localStorage.getItem('${STORAGE_KEY}') !== '${READ}') return; } catch (e) {}
  notice.hidden = true;
})(document.currentScript.parentElement)`;

/** A browser that cannot remember it would show the notice on every page: it does not. */
function hasRead(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === READ;
  } catch {
    return true;
  }
}

const hasReadOnServer = () => false;

/** It may be read in another tab. */
function onStorageChange(tell: () => void): () => void {
  window.addEventListener('storage', tell);
  return () => window.removeEventListener('storage', tell);
}

/**
 * Light cookie-consent banner.
 *
 * The site sets two cookies, both strictly necessary: the httpOnly refresh
 * token of the session, and the language chosen by the visitor (next-intl's
 * NEXT_LOCALE). Under EU RGPD / ePrivacy these don't require explicit
 * consent. This banner is informational only: it explains the cookie
 * usage and lets the user dismiss it. Choice persisted in localStorage.
 *
 * To be placed last, right under the body.
 */
export function CookieConsent() {
  const t = useTranslations('cookies');
  const isReady = useIsReady();
  const isRead = useSyncExternalStore(onStorageChange, hasRead, hasReadOnServer);
  const [isDismissed, setIsDismissed] = useState(false);

  function dismiss() {
    try {
      window.localStorage.setItem(STORAGE_KEY, READ);
    } catch {
      /* ignore */
    }
    setIsDismissed(true);
  }

  if (isRead || isDismissed) return null;

  return (
    <div
      role="region"
      aria-label={t('label')}
      // The script below may have hidden it, which React does not know.
      suppressHydrationWarning
      data-nosnippet
      // In the flow, after the page: at its end nothing is left behind the notice.
      className="sticky inset-x-0 bottom-0 z-50 border-t bg-background"
    >
      <script dangerouslySetInnerHTML={{ __html: HIDE_ONCE_READ }} />
      <div className="container flex flex-col gap-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground">
          {t('text')}{' '}
          <Link href={'/legal/cookies' as Route} className="underline hover:text-foreground">
            {t('more')}
          </Link>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Button size="sm" variant="outline" disabled={!isReady} onClick={dismiss}>
            {t('dismiss')}
          </Button>
        </div>
      </div>
    </div>
  );
}
