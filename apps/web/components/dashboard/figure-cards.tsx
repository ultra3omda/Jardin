import { Skeleton } from '@/components/ui/skeleton';
import type { DashboardOverview } from '@/lib/api/dashboard';
import type { KpiConfig } from '@/lib/dashboard/config';
import { FIGURES } from '@/lib/dashboard/figures';
import type { SchoolTerms } from '@/lib/school/use-school-terms';

import { KpiCard } from './kpi-card';

/** As many cards on a line as fit. */
const GRID = 'grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-4';

interface Props {
  cards: KpiConfig[];
  overview: DashboardOverview;
  terms: SchoolTerms;
}

/** The figures of the day. One that is not known yet says why instead of showing a zero. */
export function FigureCards({ cards, overview, terms }: Props) {
  return (
    <div className={GRID}>
      {cards.map(({ figure, ...card }) => {
        const { value, note } = FIGURES[figure](overview, terms);
        return value === null ? (
          <KpiCard
            key={figure}
            {...card}
            value={<span className="text-base font-semibold text-ink-500">{note}</span>}
          />
        ) : (
          <KpiCard key={figure} {...card} value={value} sub={note} />
        );
      })}
    </div>
  );
}

export function FigureCardsLoading({ count }: { count: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Chargement des chiffres du jour"
      className={GRID}
    >
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-32 rounded-2xl" />
      ))}
    </div>
  );
}
