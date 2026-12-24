'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { ReservedTo } from '@/components/ui/reserved-to';
import { useCanteenStats } from '@/lib/api/canteen-reservation';
import { addDays, useSchoolClock } from '@/lib/api/school-clock';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';

/** Days before today that the screen opens on. */
const LAST_WEEK = 7;

const SELECT =
  'h-10 rounded-md border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-navy-500';

export function StatsClient() {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const tField = useTranslations('fields');
  const { day, number } = useFormats();
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';

  const { today } = useSchoolClock();
  const [from, setFrom] = useState(() => addDays(today(), -LAST_WEEK));
  const [to, setTo] = useState(today);

  const { data, isLoading, isError, refetch } = useCanteenStats(from, to, {
    enabled: !!from && !!to,
  });

  const maxPerDay = useMemo(() => Math.max(1, ...(data?.perDay ?? []).map((d) => d.count)), [data]);
  const totalRegimes = useMemo(
    () => (data?.regimes ?? []).reduce((sum, r) => sum + r.count, 0),
    [data],
  );

  if (!canManage) {
    return (
      <div className="space-y-6">
        <PageHeader title={t('figuresTitle')} />
        <ReservedTo people="staff" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('figuresTitle')} description={t('figuresIntro')} />
      {/* Toolbar */}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label
            htmlFor="stats-from"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {tField('fromDay')}
          </label>
          <input
            id="stats-from"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
            className={SELECT}
          />
        </div>
        <div>
          <label
            htmlFor="stats-to"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {tField('toDay')}
          </label>
          <input
            id="stats-to"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
            className={SELECT}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2" role="status" aria-label={tCommon('loadingFigures')}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <ErrorRetry message={t('figuresNotLoaded')} onRetry={refetch} />
      ) : !data || (data.perDay.length === 0 && data.regimes.length === 0) ? (
        <div className="rounded-xl border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">{t('nothingInPeriod')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Meals per day */}
          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold text-navy-900">{t('mealsPerDay')}</h2>
            {data.perDay.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">{t('nothingInPeriod')}</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {data.perDay.map((d) => (
                  <li key={d.date} className="flex items-center gap-3">
                    <span className="w-24 shrink-0 text-sm tabular-nums text-muted-foreground">
                      {day(d.date)}
                    </span>
                    <div
                      className="h-3 flex-1 overflow-hidden rounded-full bg-muted"
                      role="img"
                      aria-label={t('mealsOn', { count: d.count, day: day(d.date) })}
                    >
                      <div
                        className="h-full rounded-full bg-navy-600"
                        style={{ width: `${(d.count / maxPerDay) * 100}%` }}
                      />
                    </div>
                    <span className="w-10 shrink-0 text-end text-sm font-medium tabular-nums">
                      {d.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Meals per diet: the same meals, counted by what the child eats */}
          <section className="rounded-xl border bg-card p-5">
            <h2 id="stats-regimes" className="font-semibold text-navy-900">
              {t('mealsPerDiet')}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t('withoutDiet')}</p>
            {data.regimes.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">{t('nothingInPeriod')}</p>
            ) : (
              <table
                aria-labelledby="stats-regimes"
                className="mt-4 min-w-full divide-y divide-border"
              >
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="py-2 text-start text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      {t('diet')}
                    </th>
                    <th
                      scope="col"
                      className="py-2 text-end text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      {t('meals')}
                    </th>
                    <th
                      scope="col"
                      className="py-2 text-end text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      {t('share')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.regimes.map((r) => (
                    <tr key={r.regime}>
                      <td className="py-2 text-sm font-medium">{t(`regimes.${r.regime}`)}</td>
                      <td className="py-2 text-end text-sm tabular-nums">{r.count}</td>
                      <td className="py-2 text-end text-sm tabular-nums text-muted-foreground">
                        {number(totalRegimes > 0 ? r.count / totalRegimes : 0, {
                          style: 'percent',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
