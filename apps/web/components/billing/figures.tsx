import type { StatusRole } from '@ecole-saas/shared';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Skeleton } from '@/components/ui/skeleton';
import { StatusIcon } from '@/components/ui/status-icon';
import { cn } from '@/lib/utils';

export interface Figure {
  label: string;
  value: string;
  /** How many it is made of: « 3 factures ». */
  note?: string;
  /** What it means, when it means something: its shape and its colour stand before its name. */
  role?: StatusRole;
  /** Shows what the figure counts in the list under it: its note is then the button. */
  show?: { label: string; onShow: () => void };
}

/** The colour of the shape before a name. The name and the amount stay in ink. */
const SHAPE_COLOUR: Record<StatusRole, string> = {
  positive: 'text-positive',
  caution: 'text-caution',
  negative: 'text-negative',
  info: 'text-info',
  rest: 'text-rest',
  neutral: 'text-neutral',
};

/**
 * The few amounts that sum up a page about money, in one band between two hairlines: they lie
 * on the paper, they are not cards (design-system/klasso/MASTER.md § 6). Four at most: more are
 * not read. Hairlines of one pixel part them, whichever way the band wraps.
 */
export function Figures({ label, figures }: { label: string; figures: Figure[] }) {
  return (
    <div role="group" aria-label={label}>
      <dl className={BAND}>
        {figures.map((figure) => (
          <FigureOfBand key={figure.label} {...figure} />
        ))}
      </dl>
    </div>
  );
}

/** How the band wraps: one column on a phone, two on a tablet, four beyond. */
const BAND =
  'grid grid-cols-1 gap-px border-y border-hairline bg-hairline sm:grid-cols-2 xl:grid-cols-4';

/**
 * The band while its amounts are on their way: its hairlines and its heights are there at once,
 * so nothing moves when the amounts come; the bars only appear once the wait is long enough to
 * be seen (`isShown`, from `useDelayedFlag`).
 */
export function FiguresSkeleton({ isShown = true }: { isShown?: boolean }) {
  const t = useTranslations('common');
  return (
    <div role="status" aria-busy="true" aria-label={t('loadingFigures')}>
      <div className={BAND}>
        {Array.from({ length: 4 }, (_, place) => (
          <div key={place} className="bg-page px-1 py-4 sm:px-4">
            <div className="flex h-5 items-center">
              {isShown && <Skeleton className="h-3 w-2/5" />}
            </div>
            <div className="mt-1 flex h-8 items-center xl:h-7 2xl:h-8">
              {isShown && <Skeleton className="h-6 w-3/5" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FigureOfBand({ label, value, note, role, show }: Figure) {
  return (
    // Alone on the last line of two columns, it takes the whole line: no grey gap beside it.
    <div className="bg-page px-1 py-4 sm:px-4 sm:last:odd:col-span-2 xl:last:odd:col-span-1">
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {role && <StatusIcon role={role} className={cn('h-4 w-4 shrink-0', SHAPE_COLOUR[role])} />}
        {label}
      </dt>
      {/* Four beside the menu leave less room to each than two on a tablet. */}
      <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground xl:text-xl 2xl:text-2xl">
        {value}
      </dd>
      {note && (
        <dd className="mt-1 text-sm text-muted-foreground">
          {show ? (
            <button
              type="button"
              onClick={show.onShow}
              className="-mx-1 -my-3 inline-flex min-h-11 items-center gap-1 rounded-sm px-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {/* Read in one sentence: « 2 factures en retard, les afficher dans la liste ». */}
              {note} <span className="sr-only">{show.label}</span>
              <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </button>
          ) : (
            note
          )}
        </dd>
      )}
    </div>
  );
}
