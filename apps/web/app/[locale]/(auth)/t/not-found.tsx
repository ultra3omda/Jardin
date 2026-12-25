'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';

import { AuthCard } from '../_components/auth-card';

/**
 * No school has this code. Here and not beside the layout of a school, which is what finds it
 * out: a layout never shows the « not found » page of its own folder.
 */
export default function UnknownSchool() {
  const t = useTranslations('auth');

  return (
    <AuthCard title={t('unknown.title')} description={t('unknown.text')}>
      <Button asChild className="w-full">
        <Link href="/login">{t('unknown.signIn')}</Link>
      </Button>
    </AuthCard>
  );
}
