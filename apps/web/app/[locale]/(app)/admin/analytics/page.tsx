'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';

import { languageTitle } from '@/components/admin/language-title';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import {
  getAnalytics,
  getOverview,
  type Analytics,
  type CategoryCount,
  type GrowthPoint,
  type Overview,
} from '@/lib/api/admin-analytics';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

const TALLEST_BAR_PX = 120;

const SCHOOL_TYPES = ['KINDERGARTEN', 'PRIMARY_SCHOOL', 'MIXED'] as const;
const ROLES = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'] as const;

export default function AdminAnalyticsPage() {
  const t = useTranslations('platform.analytics');
  const { data, isError, refetch } = useResource<Analytics>(['admin', 'analytics'], getAnalytics);

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('intro')} />
      {data ? (
        <Breakdown analytics={data} />
      ) : isError ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : (
        <TableSkeleton cols={3} />
      )}
      <Revenue />
    </div>
  );
}

function isOneOf<T extends string>(known: readonly T[], code: string): code is T {
  return (known as readonly string[]).includes(code);
}

function Breakdown({ analytics }: { analytics: Analytics }) {
  const t = useTranslations('platform.analytics');
  const tFields = useSchoolTexts('fields');
  const locale = useLocale();

  // A code that has no name yet is shown as it is.
  const typeName = (code: string) =>
    isOneOf(SCHOOL_TYPES, code) ? tFields(`schoolTypes.${code}`) : code;
  const roleName = (code: string) => (isOneOf(ROLES, code) ? tFields(`roles.${code}`) : code);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Growth rows={analytics.tenantGrowth} />
      <Bars title={t('byType')} rows={analytics.tenantsByType} nameOf={typeName} />
      <Bars
        title={t('byLanguage')}
        rows={analytics.tenantsByLocale}
        nameOf={(code) => languageTitle(code, locale)}
      />
      <Bars title={t('byRole')} rows={analytics.usersByRole} nameOf={roleName} />
    </div>
  );
}

/** One subject of the page, under its title. */
function Panel({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-lg border p-4">
      <h2 id={id} className="mb-3 text-sm font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function NothingYet() {
  const t = useTranslations('platform.analytics');
  return <p className="text-sm text-muted-foreground">{t('none')}</p>;
}

interface BarsProps {
  title: string;
  rows: CategoryCount[];
  nameOf: (code: string) => string;
}

/** The share of each kind, the longest bar being the most common one. */
function Bars({ title, rows, nameOf }: BarsProps) {
  const { number } = useFormats();
  const max = Math.max(...rows.map(({ count }) => count));
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <NothingYet />
      ) : (
        <ul className="space-y-2">
          {rows.map(({ label, count }) => (
            <li key={label}>
              <div className="flex justify-between text-sm">
                <span>{nameOf(label)}</span>
                <span className="text-muted-foreground">{number(count)}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-muted">
                <div
                  className="h-2 rounded-full bg-primary"
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** One bar a month, that a screen reader hears as « mars 2026 : 2 établissements ». */
function Growth({ rows }: { rows: GrowthPoint[] }) {
  const t = useTranslations('platform.analytics');
  const { day } = useFormats();
  const max = Math.max(...rows.map(({ cumulativeTenants }) => cumulativeTenants));
  return (
    <Panel title={t('growth')}>
      {rows.length === 0 ? (
        <NothingYet />
      ) : (
        <ol aria-label={t('growthByMonth')} className="relative flex gap-2 overflow-x-auto">
          {rows.map(({ month, cumulativeTenants: count }) => {
            const monthName = (length: 'long' | 'short') =>
              day(`${month}-01`, { month: length, year: 'numeric' });
            const inWords = t('schoolsIn', { month: monthName('long'), count });
            return (
              <li key={month} className="flex-1 text-center">
                <span className="sr-only">{inWords}</span>
                {/* The same room for all: the bars stand on one line, whatever the names under them. */}
                <div
                  aria-hidden="true"
                  className="flex items-end"
                  style={{ height: TALLEST_BAR_PX }}
                >
                  <div
                    title={inWords}
                    className="w-full rounded-t bg-primary"
                    style={{ height: `${(count / max) * 100}%` }}
                  />
                </div>
                <span aria-hidden="true" className="mt-1 block text-xs text-muted-foreground">
                  {monthName('short')}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

function Revenue() {
  const t = useTranslations('platform.revenue');
  const { money, number } = useFormats();
  const { data, isError, refetch } = useResource<Overview>(['admin', 'overview'], getOverview);
  return (
    <Panel title={t('title')}>
      {data ? (
        <dl className="grid gap-4 sm:grid-cols-3">
          <Figure label={t('monthly')} value={money(data.mrr, data.currency)} />
          <Figure label={t('yearly')} value={money(data.arr, data.currency)} />
          <Figure label={t('subscriptions')} value={number(data.activeSubscriptions)} />
        </dl>
      ) : isError ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : (
        <p className="text-sm text-muted-foreground">{t('loading')}</p>
      )}
    </Panel>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-bold text-navy-900">{value}</dd>
    </div>
  );
}
