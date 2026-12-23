'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Link } from '@/i18n/routing';
import {
  demoRequestSchema,
  type DemoRequestFormValues,
} from '@/lib/validation/demo-request.schemas';
import { DemoFormFields } from './demo-form-fields';
import { DemoFormSuccess } from './demo-form-success';
import {
  sendDemoRequest,
  type DemoRequestFailure,
  type DemoRequestReceipt,
} from './send-demo-request';
import { SupportEmailLink } from './support-email-link';

/** Without a key there is no widget: the API relies on its robot traps and rate limit. */
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';

export function DemoForm() {
  const t = useTranslations('landing.demoForm');
  const [receipt, setReceipt] = useState<DemoRequestReceipt | null>(null);
  return (
    <section id="demo-form" className="scroll-mt-16 bg-paper py-20 sm:py-24">
      <div className="container mx-auto max-w-2xl px-4">
        {receipt ? (
          <DemoFormSuccess receipt={receipt} />
        ) : (
          <>
            <div className="mx-auto max-w-xl text-center">
              <h2 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
                {t('title')}
              </h2>
              <p className="mt-4 text-ink-muted">{t('subtitle')}</p>
            </div>
            <DemoRequestForm onSent={setReceipt} />
          </>
        )}
      </div>
    </section>
  );
}

function DemoRequestForm({ onSent }: { onSent: (receipt: DemoRequestReceipt) => void }) {
  const t = useTranslations('landing.demoForm');
  const locale = useLocale();
  const widget = useRef<TurnstileInstance>(null);
  const token = useRef('');
  const [failure, setFailure] = useState<DemoRequestFailure | null>(null);
  // Before React takes over, the browser would send the form by itself: the
  // page would reload with everything typed in its address.
  const [isReady, setIsReady] = useState(false);
  useEffect(() => setIsReady(true), []);
  // No default values: they would erase what was typed before React took over.
  const form = useForm<DemoRequestFormValues>({ resolver: zodResolver(demoRequestSchema) });
  const { errors, isSubmitting } = form.formState;
  const problem = Object.keys(errors).length > 0 ? 'validation' : failure;

  const onSubmit = form.handleSubmit(async (values) => {
    if (TURNSTILE_SITE_KEY && !token.current) {
      setFailure('turnstile');
      return;
    }
    setFailure(null);
    const outcome = await sendDemoRequest({ ...values, locale, turnstileToken: token.current });
    if ('receipt' in outcome) {
      onSent(outcome.receipt);
      return;
    }
    setFailure(outcome.failure);
    // A token works once: ask for another one for the next attempt.
    token.current = '';
    widget.current?.reset();
  });

  return (
    <form onSubmit={onSubmit} className="mt-10 space-y-4" noValidate>
      <p className="text-sm text-ink-muted">{t('requiredHint')}</p>
      <DemoFormFields form={form} />
      {TURNSTILE_SITE_KEY && (
        <Turnstile
          ref={widget}
          siteKey={TURNSTILE_SITE_KEY}
          // Nothing to see unless Cloudflare needs the visitor to click.
          options={{ appearance: 'interaction-only', language: locale }}
          onSuccess={(value) => (token.current = value)}
          onExpire={() => (token.current = '')}
          onError={() => (token.current = '')}
        />
      )}
      {problem && (
        <p className="text-sm font-medium text-rose-700" role="alert">
          {t(`errors.${problem}`)}
        </p>
      )}
      <button
        type="submit"
        disabled={!isReady || isSubmitting}
        className="h-12 w-full rounded-md bg-terracotta-dark text-base font-medium text-paper transition hover:bg-teal-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-deep disabled:opacity-60"
      >
        {isSubmitting ? t('submitting') : t('submit')}
      </button>
      <DemoFormNotes />
    </form>
  );
}

/** Another way to reach us, and what becomes of the information given. */
function DemoFormNotes() {
  const t = useTranslations('landing.demoForm');
  return (
    <div className="space-y-1 text-sm text-ink-muted">
      <p>{t.rich('contact', { email: () => <SupportEmailLink /> })}</p>
      <p>
        {t.rich('privacy', {
          link: (chunks) => (
            <Link href="/legal/privacy" className="text-teal-deep underline">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}
