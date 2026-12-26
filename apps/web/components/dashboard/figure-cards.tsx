'use client';

import { useTranslations } from 'next-intl';

import { Skeleton } from '@/components/ui/skeleton';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { KpiConfig } from '@/lib/dashboard/config';
import { FIGURES, type Figure } from '@/lib/dashboard/figures';
import { useHomeWords } from '@/lib/dashboard/use-home-words';
import { cn } from '@/lib/utils';

import { KpiCard } from './kpi-card';

/**
 * One band for all the figures: hairlines above, under and between them. The gap of one pixel
 * lets the colour of the hairline show between two cells, however they wrap.
 */
const BAND = 'grid gap-px overflow-hidden border-y border-hairline bg-hairline';

/** No cell is left empty at the end of a line: it would show the colour of the hairlines. */
const COLUMNS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
};

interface Props {
  cards: KpiConfig[];
  overview: DashboardOverview;
}

/** The figures of the day. One that is not known yet says why instead of showing a zero. */
export function FigureCards({ cards, overview }: Props) {
  const tCommon = useTranslations('common');
  const words = useHomeWords();
  return (
    <ul className={cn(BAND, COLUMNS[cards.length])}>
      {cards.map(({ figure, href }) => {
        const label = words.t(`figures.${figure}`);
        const read: Figure = FIGURES[figure](overview, words);
        const { value, note } = read;
        const said = read.said ?? words.formats.list([value, note].filter((part) => part != null));
        return (
          <li key={figure}>
            <KpiCard
              href={href}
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
  return isAmount ? <span className="text-lg">{value}</span> : <>{value}</>;
}

interface LoadingProps {
  /** How many figures the band will hold. */
  count: number;
  /** The lines of « à traiter » that come before it, for those who have them. */
  lines?: number;
}

/** The shape of what is coming: the lines to handle, then the band. */
export function FigureCardsLoading({ count, lines = 0 }: LoadingProps) {
  const tCommon = useTranslations('common');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={tCommon('loadingFigures')}
      className="space-y-8"
    >
      {lines > 0 && (
        <div className="space-y-3 rounded-lg border border-hairline bg-card p-4 sm:p-5">
          {Array.from({ length: lines }, (_, index) => (
            <Skeleton key={index} className="h-11" />
          ))}
        </div>
      )}
      <div className={cn(BAND, COLUMNS[count])}>
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="bg-page px-4 py-4">
            <Skeleton className="h-[5.5rem]" />
          </div>
        ))}
      </div>
    </div>
  );
}
