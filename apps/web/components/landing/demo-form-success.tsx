'use client';

import { MailCheck } from 'lucide-react';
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
      <span
        aria-hidden
        className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-positive-soft text-positive"
      >
        <MailCheck className="h-8 w-8" />
      </span>
      <h2 className="mt-6 font-display text-3xl font-medium tracking-tight text-foreground rtl:font-display-ar rtl:text-4xl rtl:font-semibold">
        {t('success.title')}
      </h2>
      <p className="mt-4 leading-relaxed text-muted-foreground">{t('success.description')}</p>
      {receipt.confirmationSent && (
        <p className="mt-4 leading-relaxed text-muted-foreground">{t('success.confirmation')}</p>
      )}
      <p className="mt-4 leading-relaxed text-muted-foreground">
        {t.rich('contact', { email: () => <SupportEmailLink /> })}
      </p>
      {receipt.requestId && (
        <p className="mt-6 text-sm text-muted-foreground">
          {t('success.reference')}{' '}
          <span dir="ltr" className="font-mono text-foreground">
            {receipt.requestId}
          </span>
        </p>
      )}
    </div>
  );
}
