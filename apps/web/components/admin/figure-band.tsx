import { useTranslations } from 'next-intl';

import { KpiCard } from '@/components/dashboard/kpi-card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/** The band of the first screen of a school (`components/dashboard/figure-cards.tsx`). */
const BAND = 'grid gap-px overflow-hidden border-y border-hairline bg-hairline';

/**
 * No cell is left empty at the end of a line: it would show the colour of the hairlines. On a
 * phone the figures stand one under the other: an amount cannot be cut, and two side by side
 * would not fit.
 */
const COLUMNS: Record<number, string> = {
  3: 'grid-cols-1 sm:grid-cols-3',
  5: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-5',
};
/** With five figures on two columns, the last one takes the whole line. */
const ALONE_ON_ITS_LINE = 'sm:col-span-2 xl:col-span-1';

const lastOfAnOddBand = (index: number, count: number) =>
  count > 3 && count % 2 === 1 && index === count - 1 ? ALONE_ON_ITS_LINE : undefined;

export interface BandFigure {
  label: string;
  /** Written out already, by the `number` or the `money` of `useFormats`. */
  value: string;
  /** An amount is long: it is written one size down, as on the first screen of a school. */
  isAmount?: boolean;
  /** What explains the figure, under it. */
  note?: string;
  /** The page that lists what the figure counts. */
  href?: string;
}

interface FigureBandProps {
  /** What the figures are about, for screen readers, when no title above them says it. */
  label?: string;
  figures: BandFigure[];
}

/** The figures of the console, in the band of the rest of Klasso: no card, no colour. */
export function FigureBand({ label, figures }: FigureBandProps) {
  const tCommon = useTranslations('common');
  return (
    <ul aria-label={label} className={cn(BAND, COLUMNS[figures.length])}>
      {figures.map(({ label: name, value, isAmount, note, href }, index) => (
        <li key={name} className={lastOfAnOddBand(index, figures.length)}>
          <KpiCard
            href={href}
            label={name}
            name={tCommon('labelled', { label: name, value })}
            value={isAmount ? <span className="text-lg">{value}</span> : value}
            sub={note}
          />
        </li>
      ))}
    </ul>
  );
}

/** The shape of the band while its figures are read. */
export function FigureBandLoading({ count }: { count: number }) {
  const tCommon = useTranslations('common');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={tCommon('loadingFigures')}
      className={cn(BAND, COLUMNS[count])}
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={cn('bg-page px-4 py-4', lastOfAnOddBand(index, count))}>
          <Skeleton className="h-[5.5rem]" />
        </div>
      ))}
    </div>
  );
}
