'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouter } from '@/i18n/routing';
import { useBranding } from '@/lib/api/branding';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';
import { cn } from '@/lib/utils';

import { SETTINGS_COLUMN } from '../_components/settings-section';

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
    <div className={cn(SETTINGS_COLUMN, 'space-y-8')}>
      <PageHeader title={t('title')} description={t('intro')} />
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
  return <BrandingSkeleton label={t('loading')} />;
}

/** To the shape of the two sections, once the wait is long enough to be seen. */
function BrandingSkeleton({ label }: { label: string }) {
  const isShown = useDelayedFlag(true);
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-8">
      {isShown && (
        <>
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-40 w-full" />
        </>
      )}
    </div>
  );
}
