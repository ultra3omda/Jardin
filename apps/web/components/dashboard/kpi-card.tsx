import type { ReactNode } from 'react';

import { Link } from '@/i18n/routing';

interface Props {
  label: string;
  value: ReactNode;
  sub?: string;
  /** When set, the whole figure is a link to the page that lists what it counts. */
  href?: string;
  /** The same in one line, for those who hear it: « Élèves : 14, 2 classes ». */
  name?: string;
}

/** A cell of the band: it lies on the paper, between hairlines. */
const CELL = 'block h-full bg-page px-4 py-4';

/**
 * One figure of the band (design-system/klasso/pages/accueil-direction.md): its name, the number
 * in tabular figures, a note. No icon and no colour of its own: a figure informs, it is not a
 * status.
 */
export function KpiCard({ label, value, sub, href, name }: Props) {
  const inner = (
    <>
      <span className="block text-sm leading-5 text-muted-foreground">{label}</span>
      <span className="mt-1 block text-2xl font-semibold leading-8 tabular-nums text-foreground">
        {value}
      </span>
      {sub && <span className="mt-1 block text-sm leading-5 text-muted-foreground">{sub}</span>}
    </>
  );

  if (!href) return <div className={CELL}>{inner}</div>;
  return (
    <Link
      href={href as never}
      aria-label={name}
      className={`${CELL} duration-press ease-standard hover:bg-accent focus-visible:relative focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors`}
    >
      {inner}
    </Link>
  );
}
