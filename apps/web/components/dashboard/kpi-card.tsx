import type { ReactNode } from 'react';

import { Link } from '@/i18n/routing';
import type { Look } from '@/lib/dashboard/figure-looks';
import { cn } from '@/lib/utils';

import { LookMark } from './look-mark';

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
  /** Alone on its line of a phone: the sign stands beside the words, and the card stays low. */
  isLine?: boolean;
}

/** A cell of the band: it lies on the paper, between hairlines. */
const CELL = 'block h-full bg-page px-4 py-4';
const CARD = 'block h-full rounded-lg border border-hairline bg-card p-4 sm:p-5';

/**
 * One figure (design-system/klasso/pages/accueil-direction.md): its name, the number in tabular
 * figures, a note. Its sign tells what is counted; the number itself has no colour, for a figure
 * informs and is not a status.
 */
export function KpiCard({ label, value, sub, href, name, look, isLine = false }: Props) {
  const shape = look ? cn(CARD, isLine && 'flex items-center gap-4 sm:block') : CELL;
  const words = (
    <>
      <span className="block text-sm leading-5 text-muted-foreground">{label}</span>
      <span className="mt-1 block text-2xl font-semibold leading-8 tabular-nums text-foreground">
        {value}
      </span>
      {sub && <span className="mt-1 block text-sm leading-5 text-muted-foreground">{sub}</span>}
    </>
  );
  const inner = look ? (
    <>
      <LookMark look={look} />
      <span className={cn('block min-w-0', isLine ? 'sm:mt-3' : 'mt-3')}>{words}</span>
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
