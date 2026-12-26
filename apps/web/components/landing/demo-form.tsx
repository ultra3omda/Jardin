'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/routing';
import { useIsReady } from '@/lib/ui/use-is-ready';
import {
  demoRequestSchema,
  type DemoRequestFormValues,
} from '@/lib/validation/demo-request.schemas';
import { DemoFormFields } from './demo-form-fields';
import { DemoFormSuccess } from './demo-form-success';
import { SECTION_TITLE } from './section-heading';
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
    <section id="demo-form" className="scroll-mt-16 bg-page py-20 sm:py-24">
      <div className="container mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
        {receipt ? (
          <DemoFormSuccess receipt={receipt} />
        ) : (
          <>
            <div className="mx-auto max-w-xl text-center">
              <h2 className={SECTION_TITLE}>{t('title')}</h2>
              <p className="mt-4 text-muted-foreground">{t('subtitle')}</p>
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
  const isReady = useIsReady();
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
    <form
      onSubmit={onSubmit}
      className="mt-10 space-y-4 rounded-lg border border-hairline bg-card p-5 sm:p-8"
      noValidate
    >
      <p className="text-sm text-muted-foreground">{t('requiredHint')}</p>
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
      {problem && <Notice role="negative">{t(`errors.${problem}`)}</Notice>}
      {/* The button keeps its name and its width while the request is on its way. */}
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={!isReady}
        loading={isSubmitting}
      >
        {t('submit')}
      </Button>
      <DemoFormNotes />
    </form>
  );
}

/** Another way to reach us, and what becomes of the information given. */
function DemoFormNotes() {
  const t = useTranslations('landing.demoForm');
  return (
    <div className="space-y-1 text-sm text-muted-foreground">
      <p>{t.rich('contact', { email: () => <SupportEmailLink /> })}</p>
      <p>
        {t.rich('privacy', {
          link: (chunks) => (
            <Link
              href="/legal/privacy"
              className="rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}
