'use client';

import { useTranslations } from 'next-intl';

import { Skeleton } from '@/components/ui/skeleton';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { KpiConfig } from '@/lib/dashboard/config';
import { FIGURE_LOOKS } from '@/lib/dashboard/figure-looks';
import { FIGURES, type Figure } from '@/lib/dashboard/figures';
import { useHomeWords } from '@/lib/dashboard/use-home-words';
import { cn } from '@/lib/utils';

import { KpiCard } from './kpi-card';

const GRID = 'grid gap-3 sm:gap-4';

/** No place is left empty at the end of a line. */
const COLUMNS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 xl:grid-cols-4',
};

/** On a phone, three figures stand one under the other: see `COLUMNS`. */
const isOneByLine = (count: number) => count % 2 === 1;

interface Props {
  cards: KpiConfig[];
  overview: DashboardOverview;
}

/** The figures of the day. One that is not known yet says why instead of showing a zero. */
export function FigureCards({ cards, overview }: Props) {
  const tCommon = useTranslations('common');
  const words = useHomeWords();
  return (
    <ul className={cn(GRID, COLUMNS[cards.length])}>
      {cards.map(({ figure, href }) => {
        const label = words.t(`figures.${figure}`);
        const read: Figure = FIGURES[figure](overview, words);
        const { value, note } = read;
        const said = read.said ?? words.formats.list([value, note].filter((part) => part != null));
        return (
          <li key={figure}>
            <KpiCard
              href={href}
              look={FIGURE_LOOKS[figure]}
              share={read.share}
              isLine={isOneByLine(cards.length)}
              label={label}
              name={tCommon('labelled', { label, value: said })}
              value={<Value figure={read} />}
              sub={value === null ? undefined : note}
            />
          </li>
        );
      })}
    </ul>
  );
}

function Value({ figure: { value, note, isAmount } }: { figure: Figure }) {
  if (value === null) {
    return <span className="text-base font-semibold text-muted-foreground">{note}</span>;
  }
  return isAmount ? <span className="text-xl">{value}</span> : <>{value}</>;
}

/** The shape of the figures that are coming, `count` of them. */
export function FigureCardsLoading({ count }: { count: number }) {
  const tCommon = useTranslations('common');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={tCommon('loadingFigures')}
      className={cn(GRID, COLUMNS[count])}
    >
      {Array.from({ length: count }, (_, index) => (
        <Skeleton
          key={index}
          className={cn('rounded-2xl', isOneByLine(count) ? 'h-28 sm:h-36' : 'h-52 sm:h-36')}
        />
      ))}
    </div>
  );
}
