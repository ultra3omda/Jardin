'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouter } from '@/i18n/routing';
import { useBranding } from '@/lib/api/branding';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { BrandingForm } from './branding-form';

export default function BrandingSettingsPage() {
  const t = useTranslations('settings.look');
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  const isAllowed = role === 'SCHOOL_ADMIN' || role === 'SUPER_ADMIN';

  useEffect(() => {
    if (role && !isAllowed) router.replace('/dashboard' as Route);
  }, [role, isAllowed, router]);

  if (!isAllowed) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('intro')}</p>
      </header>
      <Branding />
    </div>
  );
}

/** The form opens on what is kept, never on the look of Klasso in its place. */
function Branding() {
  const t = useTranslations('settings.look');
  const errorMessage = useErrorMessage();
  const { data, error, refetch } = useBranding();
  if (data) return <BrandingForm stored={data} />;
  if (error) return <ErrorRetry message={errorMessage(error)} onRetry={refetch} />;
  return (
    <div role="status" aria-label={t('loading')} className="space-y-6">
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-56 w-full" />
    </div>
  );
}
