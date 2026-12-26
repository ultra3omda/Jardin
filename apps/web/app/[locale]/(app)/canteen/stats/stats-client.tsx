'use client';

import { ChartNoAxesColumn } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';

import { WaitingList } from '@/components/crud/resource-list-page';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { useCanteenStats, type CanteenStats } from '@/lib/api/canteen-reservation';
import { addDays, useSchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';

/** Days before today that the screen opens on. */
const LAST_WEEK = 7;

const FIELD_LABEL = 'mb-1.5 block text-sm font-medium text-foreground';
/** A group of figures lies on the paper, under its title: it is not a card. */
const SECTION_TITLE = 'text-lg font-semibold leading-[1.625rem] text-foreground';

export function StatsClient() {
  const t = useTranslations('canteen');
  const tField = useTranslations('fields');

  const { today } = useSchoolClock();
  const [from, setFrom] = useState(() => addDays(today(), -LAST_WEEK));
  const [to, setTo] = useState(today);

  const { data, isLoading, isError, refetch } = useCanteenStats(from, to, {
    enabled: !!from && !!to,
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t('figuresTitle')} description={t('figuresIntro')} />
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="stats-from" className={FIELD_LABEL}>
            {tField('fromDay')}
          </label>
          <Input
            id="stats-from"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
            className="w-auto"
          />
        </div>
        <div>
          <label htmlFor="stats-to" className={FIELD_LABEL}>
            {tField('toDay')}
          </label>
          <Input
            id="stats-to"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
            className="w-auto"
          />
        </div>
      </div>

      <WaitingList isLoading={isLoading} cols={3} rows={4}>
        {isError ? (
          <ErrorRetry message={t('figuresNotLoaded')} onRetry={refetch} />
        ) : !data || (data.perDay.length === 0 && data.regimes.length === 0) ? (
          <EmptyState
            icon={<ChartNoAxesColumn className="h-8 w-8" aria-hidden="true" />}
            title={t('nothingInPeriod')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
            <MealsPerDay perDay={data.perDay} />
            <MealsPerDiet regimes={data.regimes} />
          </div>
        )}
      </WaitingList>
    </div>
  );
}

/** One bar a day, in the colour of the school, with its count written at its end. */
function MealsPerDay({ perDay }: { perDay: CanteenStats['perDay'] }) {
  const t = useTranslations('canteen');
  const { day } = useFormats();
  const titleId = useId();
  const most = useMemo(() => Math.max(1, ...perDay.map((d) => d.count)), [perDay]);

  return (
    <section aria-labelledby={titleId} className="space-y-4">
      <h2 id={titleId} className={SECTION_TITLE}>
        {t('mealsPerDay')}
      </h2>
      {perDay.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('nothingInPeriod')}</p>
      ) : (
        <ul className="space-y-3">
          {perDay.map((d) => (
            <li key={d.date} className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-sm tabular-nums text-muted-foreground">
                {day(d.date)}
              </span>
              <div
                className="h-3 flex-1 overflow-hidden rounded-full bg-sunken"
                role="img"
                aria-label={t('mealsOn', { count: d.count, day: day(d.date) })}
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(d.count / most) * 100}%` }}
                />
              </div>
              <span className="w-10 shrink-0 text-end text-sm font-semibold tabular-nums">
                {d.count}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The same meals, counted by what the child eats. */
function MealsPerDiet({ regimes }: { regimes: CanteenStats['regimes'] }) {
  const t = useTranslations('canteen');
  const { number } = useFormats();
  const titleId = useId();
  const total = useMemo(() => regimes.reduce((sum, r) => sum + r.count, 0), [regimes]);

  return (
    <section aria-labelledby={titleId} className="space-y-4">
      <div className="space-y-1">
        <h2 id={titleId} className={SECTION_TITLE}>
          {t('mealsPerDiet')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('withoutDiet')}</p>
      </div>
      {regimes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('nothingInPeriod')}</p>
      ) : (
        <Table label={t('mealsPerDiet')}>
          <TableHead>
            <Th>{t('diet')}</Th>
            <Th isNumber>{t('meals')}</Th>
            <Th isNumber>{t('share')}</Th>
          </TableHead>
          <TableBody>
            {regimes.map((r) => (
              <Tr key={r.regime}>
                <Td className="font-medium">{t(`regimes.${r.regime}`)}</Td>
                <Td isNumber>{r.count}</Td>
                <Td isNumber className="text-muted-foreground">
                  {number(total > 0 ? r.count / total : 0, { style: 'percent' })}
                </Td>
              </Tr>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
