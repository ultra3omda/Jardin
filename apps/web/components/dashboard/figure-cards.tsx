'use client';

import { useTranslations } from 'next-intl';

import { Skeleton } from '@/components/ui/skeleton';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { KpiConfig } from '@/lib/dashboard/config';
import { FIGURES, type Figure } from '@/lib/dashboard/figures';
import { useHomeWords } from '@/lib/dashboard/use-home-words';

import { KpiCard } from './kpi-card';

/** As many cards on a line as fit. */
const GRID = 'grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-4';

interface Props {
  cards: KpiConfig[];
  overview: DashboardOverview;
}

/** The figures of the day. One that is not known yet says why instead of showing a zero. */
export function FigureCards({ cards, overview }: Props) {
  const tCommon = useTranslations('common');
  const words = useHomeWords();
  return (
    <div className={GRID}>
      {cards.map(({ figure, ...card }) => {
        const label = words.t(`figures.${figure}`);
        const read: Figure = FIGURES[figure](overview, words);
        const { value, note } = read;
        const said = read.said ?? words.formats.list([value, note].filter((part) => part != null));
        return (
          <KpiCard
            key={figure}
            {...card}
            label={label}
            name={tCommon('labelled', { label, value: said })}
            value={<Value figure={read} />}
            sub={value === null ? undefined : note}
          />
        );
      })}
    </div>
  );
}

function Value({ figure: { value, note, isAmount } }: { figure: Figure }) {
  if (value === null) return <span className="text-base font-semibold text-ink-500">{note}</span>;
  return isAmount ? <span className="text-lg">{value}</span> : <>{value}</>;
}

export function FigureCardsLoading({ count }: { count: number }) {
  const tCommon = useTranslations('common');
  return (
    <div role="status" aria-busy="true" aria-label={tCommon('loadingFigures')} className={GRID}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-32 rounded-2xl" />
      ))}
    </div>
  );
}
