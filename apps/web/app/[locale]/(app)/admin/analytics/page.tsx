'use client';

import { useLocale, useTranslations } from 'next-intl';

import { FigureBand, FigureBandLoading } from '@/components/admin/figure-band';
import { languageTitle } from '@/components/admin/language-title';
import { NothingYet, Panel } from '@/components/dashboard/panel';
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

import { BarLine } from './bar-line';

const SCHOOL_TYPES = ['KINDERGARTEN', 'PRIMARY_SCHOOL', 'MIXED'] as const;
const ROLES = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'] as const;
/** The figures of the revenue, for the shape shown while they are read. */
const REVENUE_FIGURES = 3;

export default function AdminAnalyticsPage() {
  const t = useTranslations('platform.analytics');
  const { data, isError, refetch } = useResource<Analytics>(['admin', 'analytics'], getAnalytics);

  return (
    <div className="space-y-8">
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
    <div className="grid gap-x-8 gap-y-8 lg:grid-cols-2">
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

interface BarsProps {
  title: string;
  rows: CategoryCount[];
  nameOf: (code: string) => string;
}

/** The share of each kind, the longest bar being the most common one. */
function Bars({ title, rows, nameOf }: BarsProps) {
  const t = useTranslations('platform.analytics');
  const { number } = useFormats();
  const max = Math.max(...rows.map(({ count }) => count));
  return (
    <Panel title={title} isPlain>
      {rows.length === 0 ? (
        <NothingYet>{t('none')}</NothingYet>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ label, count }) => (
            <BarLine key={label} name={nameOf(label)} value={number(count)} share={count / max} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** One bar a month, that a screen reader hears as « mars 2026 : 2 établissements ». */
function Growth({ rows }: { rows: GrowthPoint[] }) {
  const t = useTranslations('platform.analytics');
  const { day, number } = useFormats();
  const max = Math.max(...rows.map(({ cumulativeTenants }) => cumulativeTenants));
  return (
    <Panel title={t('growth')} isPlain>
      {rows.length === 0 ? (
        <NothingYet>{t('none')}</NothingYet>
      ) : (
        <ol aria-label={t('growthByMonth')} className="space-y-3">
          {rows.map(({ month, cumulativeTenants: count }) => {
            const monthName = day(`${month}-01`, { month: 'long', year: 'numeric' });
            return (
              <BarLine
                key={month}
                name={monthName}
                value={number(count)}
                share={count / max}
                said={t('schoolsIn', { month: monthName, count })}
              />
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
    <Panel title={t('title')} isPlain>
      {data ? (
        <FigureBand
          figures={[
            { label: t('monthly'), value: money(data.mrr, data.currency), isAmount: true },
            { label: t('yearly'), value: money(data.arr, data.currency), isAmount: true },
            { label: t('subscriptions'), value: number(data.activeSubscriptions) },
          ]}
        />
      ) : isError ? (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : (
        <FigureBandLoading count={REVENUE_FIGURES} />
      )}
    </Panel>
  );
}
