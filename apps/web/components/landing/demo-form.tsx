'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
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
    <section id="demo-form" className="scroll-mt-16 bg-sunken py-16 sm:py-24">
      {receipt ? (
        <div className="container mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
          <DemoFormSuccess receipt={receipt} />
        </div>
      ) : (
        <div className="container mx-auto grid items-start gap-10 px-4 sm:px-6 lg:grid-cols-[2fr_3fr] lg:gap-16 lg:px-8">
          <div>
            <h2 className={SECTION_TITLE}>{t('title')}</h2>
            <p className="mt-4 text-lg text-muted-foreground">{t('subtitle')}</p>
            <NextSteps />
            <Illustration
              name="accueil-messages"
              width={PICTURE_WIDTH}
              className="mt-10 hidden aspect-[4/3] w-full rounded-2xl object-cover lg:block"
            />
          </div>
          <DemoRequestForm onSent={setReceipt} />
        </div>
      )}
    </section>
  );
}

/** The school gate, beside the form of a wide screen: on a phone the form comes first. */
const PICTURE_WIDTH = 480;

const STEPS = ['call', 'demo', 'files'] as const;

/** What follows the request, in order: nobody leaves an address without knowing why. */
function NextSteps() {
  const t = useTranslations('landing.demoForm.next');
  return (
    <div className="mt-10">
      <h3 className="text-lg font-semibold text-foreground">{t('title')}</h3>
      <ol className="mt-5 space-y-6">
        {STEPS.map((step, place) => (
          <li key={step} className="flex gap-4">
            <span
              aria-hidden
              className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-primary/10 font-semibold text-primary"
            >
              {place + 1}
            </span>
            <div>
              <p className="font-semibold text-foreground">{t(`steps.${step}.title`)}</p>
              <p className="mt-1 leading-relaxed text-muted-foreground">
                {t(`steps.${step}.text`)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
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
      className="space-y-4 rounded-2xl border border-hairline bg-card p-5 sm:p-8"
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
      <Button type="submit" size="lg" className="w-full" disabled={!isReady} loading={isSubmitting}>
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
