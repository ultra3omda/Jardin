'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

import {
  BareDocument,
  primaryActionStyle,
  secondaryActionStyle,
} from '@/components/errors/bare-document';
import { detectLocale } from '@/lib/i18n/locale-path';
import ar from '@/messages/ar.json';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import fr from '@/messages/fr.json';

const TEXTS: Record<string, typeof fr.errors.page> = {
  fr: fr.errors.page,
  en: en.errors.page,
  es: es.errors.page,
  ar: ar.errors.page,
};

/** Shown in the browser when the layout of the site itself crashes. */
export default function GlobalError({ error }: { error: Error }) {
  const locale = detectLocale(window.location.pathname, Object.keys(TEXTS), 'fr');
  const texts = TEXTS[locale] ?? fr.errors.page;

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <BareDocument locale={locale} title={texts.crashTitle} text={texts.crashText}>
      <button type="button" style={primaryActionStyle} onClick={() => window.location.reload()}>
        {texts.reload}
      </button>
      <a href={`/${locale}`} style={secondaryActionStyle}>
        {texts.home}
      </a>
    </BareDocument>
  );
}
