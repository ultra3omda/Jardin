'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { KpiSkeleton } from '@/components/ui/kpi-skeleton';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import { getOverview, type Overview } from '@/lib/api/admin-analytics';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

export default function AdminOverviewPage() {
  const t = useTranslations('platform.overview');
  const { data, isError, refetch } = useResource<Overview>(['admin', 'overview'], getOverview);

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('intro')} />
      {data ? (
        <Figures overview={data} />
      ) : isError ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : (
        <KpiSkeleton />
      )}
      <Shortcuts />
    </div>
  );
}

function Figures({ overview }: { overview: Overview }) {
  const t = useTranslations('platform');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const { money, number } = useFormats();
  const { activeSubscriptions, arr, currency, mrr } = overview;
  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Figure label={t('overview.schools')} value={number(overview.tenants)} />
      <Figure label={t('overview.users')} value={number(overview.users)} />
      <Figure label={tFields('students')} value={number(overview.students)} />
      <Figure label={t('overview.waitingDemos')} value={number(overview.pendingDemoRequests)} />
      {/* An amount is long: with one column it would come out of its card. */}
      <Figure label={t('revenue.monthly')} value={money(mrr, currency)} className="sm:col-span-2">
        <Detail>{t('revenue.subscriptionCount', { count: activeSubscriptions })}</Detail>
        <Detail>
          {tCommon('labelled', { label: t('revenue.yearly'), value: money(arr, currency) })}
        </Detail>
      </Figure>
    </dl>
  );
}

interface FigureProps {
  label: string;
  value: string;
  className?: string;
  /** What explains the figure, under it. */
  children?: ReactNode;
}

function Figure({ label, value, className, children }: FigureProps) {
  return (
    <div className={cn('rounded-xl border bg-white p-4 shadow-sm', className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold text-navy-900">{value}</dd>
      {children}
    </div>
  );
}

function Detail({ children }: { children: ReactNode }) {
  return <dd className="mt-1 text-xs text-muted-foreground">{children}</dd>;
}

/** Where the platform team goes from here, even when the figures cannot be read. */
function Shortcuts() {
  const t = useTranslations('platform');
  const places = [
    { href: '/admin/tenants', label: t('overview.manageSchools') },
    { href: '/admin/demo', label: t('demo.title') },
    { href: '/admin/analytics', label: t('analytics.link') },
    { href: '/admin/audit', label: t('overview.auditLog') },
  ];
  return (
    <div className="flex flex-wrap gap-3">
      {places.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
