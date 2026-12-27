import type { StatusRole } from '@ecole-saas/shared';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { LookMark } from '@/components/dashboard/look-mark';
import type { PictoName } from '@/components/pictos/drawings';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusIcon } from '@/components/ui/status-icon';
import { TINTS } from '@/lib/dashboard/tints';
import { cn } from '@/lib/utils';

export interface Figure {
  label: string;
  value: string;
  /** How many it is made of: « 3 factures ». */
  note?: string;
  /** Its sign, on the tint of money: the figures of a page are told apart before they are read. */
  picto: PictoName;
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

/**
 * One under the other on a narrow phone, where half a line would cut an amount; then two by two,
 * and the four side by side on a wide screen.
 */
const CARDS = 'grid gap-3 min-[400px]:grid-cols-2 sm:gap-4 xl:grid-cols-4';
const CARD =
  'relative rounded-2xl border border-hairline bg-card p-4 max-[399px]:min-h-[4.5rem] max-[399px]:ps-[4.5rem]';
/** Its sign: over the name, or before it on a narrow phone, so that the card stays low. */
const SIGN = 'block max-[399px]:absolute max-[399px]:start-4 max-[399px]:top-4';
/** Alone on the last line of two columns, it takes the whole line. */
const LAST_ALONE = 'min-[400px]:max-xl:last:odd:col-span-2';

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
            <span className={cn(SIGN, 'h-12 w-11 rounded-b-md rounded-t-[1.375rem] bg-sunken')} />
            <div className="flex h-5 items-center min-[400px]:mt-3">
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

function FigureCard({ label, value, note, picto, role, show }: Figure) {
  return (
    <div className={cn(CARD, LAST_ALONE)}>
      <dt className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <span className={cn(SIGN, 'min-[400px]:mb-1.5 min-[400px]:w-full')}>
          <LookMark look={{ picto, tint: TINTS.money }} />
        </span>
        {role && <StatusIcon role={role} className={cn('h-4 w-4 shrink-0', SHAPE_COLOUR[role])} />}
        {label}
      </dt>
      {/* An amount is long: two beside each other on a phone leave less room than on a tablet. */}
      <dd className="mt-1 break-words text-lg font-semibold tabular-nums text-foreground min-[400px]:max-[429px]:text-base sm:text-2xl xl:text-xl 2xl:text-2xl">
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
