'use client';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { LoginForm } from '../_components/login-form';
import { WaitingCard } from '../_components/waiting-card';

export default function LoginPage() {
  const t = useTranslations('common');

  // The form reads the address, which nobody knows while the page is built.
  return (
    <Suspense fallback={<WaitingCard>{t('loading')}</WaitingCard>}>
      <LoginForm />
    </Suspense>
  );
}
