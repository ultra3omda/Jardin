import type { StatusRole } from '@ecole-saas/shared';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { LookMark } from '@/components/dashboard/look-mark';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusIcon } from '@/components/ui/status-icon';
import { TINTS } from '@/lib/dashboard/figure-looks';
import { cn } from '@/lib/utils';

export interface Figure {
  label: string;
  value: string;
  /** How many it is made of: « 3 factures ». */
  note?: string;
  /** Its sign, on the tint of money: the figures of a page are told apart before they are read. */
  icon: LucideIcon;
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
 * The few amounts that sum up a page about money, one card each with its sign, like the figures of
 * a first screen (design-system/klasso/MASTER.md § 6). Four at most: more are not read.
 */
export function Figures({ label, figures }: { label: string; figures: Figure[] }) {
  return (
    <div role="group" aria-label={label}>
      <dl className={CARDS}>
        {figures.map((figure) => (
          <FigureCard key={figure.label} {...figure} />
        ))}
      </dl>
    </div>
  );
}

/** Two by two, from a phone to a tablet; the four side by side beyond. */
const CARDS = 'grid gap-3 min-[360px]:grid-cols-2 sm:gap-4 xl:grid-cols-4';
const CARD = 'rounded-lg border border-hairline bg-card p-4';
/** Alone on the last line of two columns, it takes the whole line. */
const LAST_ALONE = 'min-[360px]:max-xl:last:odd:col-span-2';

/**
 * The cards while their amounts are on their way: their edges and their heights are there at once,
 * so nothing moves when the amounts come; the bars only appear once the wait is long enough to
 * be seen (`isShown`, from `useDelayedFlag`).
 */
export function FiguresSkeleton({ isShown = true }: { isShown?: boolean }) {
  const t = useTranslations('common');
  return (
    <div role="status" aria-busy="true" aria-label={t('loadingFigures')}>
      <div className={CARDS}>
        {Array.from({ length: 4 }, (_, place) => (
          <div key={place} className={CARD}>
            <span className="block h-10 w-10 rounded-lg bg-sunken" />
            <div className="mt-3 flex h-5 items-center">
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

function FigureCard({ label, value, note, icon, role, show }: Figure) {
  return (
    <div className={cn(CARD, LAST_ALONE)}>
      <dt className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <span className="mb-1.5 block w-full">
          <LookMark look={{ icon, tint: TINTS.money }} />
        </span>
        {role && <StatusIcon role={role} className={cn('h-4 w-4 shrink-0', SHAPE_COLOUR[role])} />}
        {label}
      </dt>
      {/* An amount is long: two beside each other on a phone leave less room than on a tablet. */}
      <dd className="mt-1 break-words text-base font-semibold tabular-nums text-foreground min-[430px]:text-lg sm:text-2xl xl:text-xl 2xl:text-2xl">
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
