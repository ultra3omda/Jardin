import { useId, type ReactNode } from 'react';

import { Link } from '@/i18n/routing';

interface Props {
  title: string;
  /** The page that shows all of what the panel only gives a glimpse of. */
  link?: { label: string; href: string };
  children: ReactNode;
}

/** A part of the first screen: its title, the way to the rest, and what it tells. */
export function Panel({ title, link, children }: Props) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="rounded-2xl bg-surface p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-sm font-bold text-ink-900">
          {title}
        </h2>
        {link && (
          <Link
            href={link.href}
            className="rounded text-xs font-semibold text-ambre-600 hover:text-ambre-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Said in place of the content of a panel that has none. */
export function NothingYet({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-ink-500">{children}</p>;
}

interface AndOthersProps {
  shown: number;
  total: number;
  /** « et 3 autres »: some languages name what is counted. */
  say: (others: number) => string;
}

/** What a panel leaves out. `shown` lines out of `total` are on the screen. */
export function AndOthers({ shown, total, say }: AndOthersProps) {
  const others = total - shown;
  if (others <= 0) return null;
  return <p className="mt-2 text-xs text-ink-500">{say(others)}</p>;
}
