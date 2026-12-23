'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import type { DemoRequestReceipt } from './send-demo-request';
import { SupportEmailLink } from './support-email-link';

/** Replaces the form once the request is saved: what happens next, and its reference. */
export function DemoFormSuccess({ receipt }: { receipt: DemoRequestReceipt }) {
  const t = useTranslations('landing.demoForm');
  const message = useRef<HTMLDivElement>(null);

  // The button that had the focus is gone: move it here, so the news is read out.
  useEffect(() => message.current?.focus(), []);

  return (
    <div
      ref={message}
      role="status"
      tabIndex={-1}
      className="mx-auto max-w-md text-center focus:outline-none"
    >
      <svg
        aria-hidden
        viewBox="0 0 80 80"
        className="mx-auto h-20 w-20 text-terracotta"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M10 24 L 40 44 L 70 24" />
        <path d="M10 24 V 60 H 70 V 24" />
        <path d="M10 60 L 40 40 L 70 60" />
        <path d="M52 8 V 24 M 44 14 H 60" strokeLinecap="round" />
      </svg>
      <h2 className="mt-6 font-display text-3xl font-semibold text-ink">{t('success.title')}</h2>
      <p className="mt-4 leading-relaxed text-ink-muted">{t('success.description')}</p>
      {receipt.confirmationSent && (
        <p className="mt-4 leading-relaxed text-ink-muted">{t('success.confirmation')}</p>
      )}
      <p className="mt-4 leading-relaxed text-ink-muted">
        {t.rich('contact', { email: () => <SupportEmailLink /> })}
      </p>
      {receipt.requestId && (
        <p className="mt-6 text-sm text-ink-muted">
          {t('success.reference')}{' '}
          <span dir="ltr" className="font-mono text-ink">
            {receipt.requestId}
          </span>
        </p>
      )}
    </div>
  );
}
