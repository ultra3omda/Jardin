import { useId, type ReactNode } from 'react';

import { Surface } from '@/components/ui/card';
import { Link } from '@/i18n/routing';

interface Props {
  title: string;
  /** The page that shows all of what the panel only gives a glimpse of. */
  link?: { label: string; href: string };
  /**
   * Laid in a card. Only what is to be handled is: the rest lies on the paper, or everything
   * would look the same (design-system/klasso/MASTER.md § 6).
   */
  isCard?: boolean;
  children: ReactNode;
}

/** A part of the first screen: its title, the way to the rest, and what it tells. */
export function Panel({ title, link, isCard = false, children }: Props) {
  const titleId = useId();
  const content = (
    <>
      <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <h2 id={titleId} className="text-lg font-semibold leading-[1.625rem] text-foreground">
          {title}
        </h2>
        {link && (
          <Link
            href={link.href}
            className="inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-primary ring-offset-background hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </>
  );
  if (!isCard) return <section aria-labelledby={titleId}>{content}</section>;
  return (
    <Surface asChild>
      <section aria-labelledby={titleId}>{content}</section>
    </Surface>
  );
}

/** Said in place of the content of a panel that has none. */
export function NothingYet({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-muted-foreground">{children}</p>;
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
  return <p className="mt-2 text-sm text-muted-foreground">{say(others)}</p>;
}
