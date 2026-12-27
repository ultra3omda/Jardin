import type { ReactNode } from 'react';

import { Link } from '@/i18n/routing';
import type { Look } from '@/lib/dashboard/figure-looks';
import { cn } from '@/lib/utils';

import { ArchGauge } from './arch-gauge';

interface Props {
  label: string;
  value: ReactNode;
  sub?: string;
  /** When set, the whole figure is a link to the page that lists what it counts. */
  href?: string;
  /** The same in one line, for those who hear it: « Élèves : 14, 2 classes ». */
  name?: string;
  /** With its sign, the figure is a card of a first screen; without, a cell of a band. */
  look?: Look;
  /** How much of the whole the figure is, from 0 to 1: the edge of its door fills up as much. */
  share?: number;
  /** Alone on its line of a phone: the sign stands beside the words, and the card stays low. */
  isLine?: boolean;
}

/** A cell of the band: it lies on the paper, between hairlines. */
const CELL = 'block h-full bg-page px-4 py-4';
/** A card has the colour of its subject: no outline, and the corners of what is friendly. */
const CARD = 'flex h-full gap-3 rounded-2xl p-4 sm:flex-row-reverse sm:justify-between sm:p-5';

/**
 * One figure (design-system/klasso/pages/accueil-direction.md): its name, the number in tabular
 * figures, a note. Its card has the colour of what is counted; the number itself has none, for a
 * figure informs and is not a status.
 */
export function KpiCard({ label, value, sub, href, name, look, share, isLine = false }: Props) {
  const shape = look
    ? cn(CARD, look.tint, isLine ? 'items-center sm:items-start' : 'flex-col')
    : CELL;
  const quiet = look ? undefined : 'text-muted-foreground';
  const words = (
    <>
      <span className={cn('block text-sm leading-5', quiet, look && 'font-medium')}>{label}</span>
      <span
        className={cn(
          'mt-1 block font-semibold tabular-nums text-foreground',
          look ? 'text-3xl leading-9' : 'text-2xl leading-8',
        )}
      >
        {value}
      </span>
      {sub && <span className={cn('mt-1 block text-sm leading-5', quiet)}>{sub}</span>}
    </>
  );
  const inner = look ? (
    <>
      <ArchGauge picto={look.picto} share={share} />
      <span className="block min-w-0">{words}</span>
    </>
  ) : (
    words
  );

  if (!href) return <div className={shape}>{inner}</div>;
  return (
    <Link
      href={href as never}
      aria-label={name}
      className={cn(
        shape,
        'duration-press ease-standard focus-visible:relative focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        look
          ? 'hover:shadow-raised motion-safe:transition-shadow'
          : 'hover:bg-accent motion-safe:transition-colors',
      )}
    >
      {inner}
    </Link>
  );
}
