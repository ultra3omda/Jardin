'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';

const STORAGE_KEY = 'ecole-saas-cookie-ack';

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
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const ack = window.localStorage.getItem(STORAGE_KEY);
      if (ack !== '1') {
        setVisible(true);
      }
    } catch {
      // SSR / localStorage disabled — silently no-op.
    }
  }, []);

  function dismiss() {
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* ignore */
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label={t('label')}
      // In the flow, after the page: at its end nothing is left behind the notice.
      className="sticky inset-x-0 bottom-0 z-50 border-t bg-background"
    >
      <div className="container flex flex-col gap-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground">
          {t('text')}{' '}
          <Link href={'/legal/cookies' as Route} className="underline hover:text-foreground">
            {t('more')}
          </Link>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Button size="sm" variant="outline" onClick={dismiss}>
            {t('dismiss')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default CookieConsent;
