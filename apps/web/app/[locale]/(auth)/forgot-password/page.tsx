'use client';

import { MailCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { forgotPassword } from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '@/lib/validation/auth.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { AuthCard } from '../_components/auth-card';
import { Refusal } from '../_components/refusal';
import { useAuthPath, useSchoolOfAddress } from '../_components/school-of-address';
import { SubmitButton } from '../_components/submit-button';
import { TextField } from '../_components/text-field';
import { useEarlyTyping } from '../_components/use-early-typing';

interface AddressFormProps {
  /** Back from a first try: the person is about to type another address. */
  isAgain: boolean;
  onSent: () => void;
}

function AddressForm({ isAgain, onSent }: AddressFormProps) {
  const t = useTranslations('auth');
  const tFields = useTranslations('fields');
  const authPath = useAuthPath();
  const school = useSchoolOfAddress();
  const errorMessage = useErrorMessage();
  const [error, setError] = useState<unknown>(null);
  const form = useForm<ForgotPasswordFormValues>({
    resolver: useSchemaResolver(forgotPasswordSchema),
    defaultValues: { email: '', tenantSlug: school?.slug ?? '' },
  });
  const formRef = useEarlyTyping(form);

  async function send(values: ForgotPasswordFormValues) {
    setError(null);
    try {
      await forgotPassword(values);
      onSent();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <AuthCard title={t('forgot.title')} description={t('forgot.text')}>
      <Form {...form}>
        <form ref={formRef} onSubmit={form.handleSubmit(send)} noValidate className="space-y-5">
          {Boolean(error) && <Refusal>{errorMessage(error)}</Refusal>}
          <TextField
            control={form.control}
            name="email"
            label={tFields('email')}
            type="email"
            autoComplete="email"
            dir="ltr"
            autoFocus={isAgain}
          />
          <SubmitButton isSending={form.formState.isSubmitting}>{t('forgot.send')}</SubmitButton>
        </form>
      </Form>
      <BackLink href={authPath('login')} label={t('back')} />
    </AuthCard>
  );
}

/** Says the same whether the address has an account or not: anybody can type one. */
function LinkSent({ onAgain }: { onAgain: () => void }) {
  const t = useTranslations('auth');
  const authPath = useAuthPath();

  return (
    <AuthCard title={t('forgot.sent')} icon={MailCheck} isResult description={t('forgot.sentText')}>
      <p className="text-sm text-muted-foreground">{t('forgot.nothing')}</p>
      <Button variant="outline" className="w-full" onClick={onAgain}>
        {t('forgot.again')}
      </Button>
      <BackLink href={authPath('login')} label={t('back')} />
    </AuthCard>
  );
}

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<'first' | 'sent' | 'again'>('first');

  if (step === 'sent') return <LinkSent onAgain={() => setStep('again')} />;
  return <AddressForm isAgain={step === 'again'} onSent={() => setStep('sent')} />;
}
