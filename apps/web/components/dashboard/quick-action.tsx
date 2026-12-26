import { ChevronRight } from 'lucide-react';
import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { ActionConfig } from '@/lib/dashboard/config';
import type { HomeWords } from '@/lib/dashboard/use-home-words';
import { cn } from '@/lib/utils';

interface Props {
  actions: ActionConfig[];
  t: HomeWords['t'];
}

interface ShortcutsProps extends Props {
  /** For who holds a phone in one hand: lines of 56 pixels and a text of 16. */
  isRoomy?: boolean;
}

/**
 * The shortcuts of the first screen: outline buttons on a line, not cards. The one thing a role
 * comes to do (`isMain`) is the only filled button of the screen.
 */
export function Shortcuts({ actions, t, isRoomy = false }: ShortcutsProps) {
  return (
    <nav aria-label={t('shortcuts')}>
      <ul className={cn('flex flex-wrap gap-3', isRoomy && 'flex-col sm:flex-row')}>
        {actions.map(({ label, href, icon: Icon, isMain }) => (
          <li key={href}>
            <Button
              asChild
              variant={isMain ? 'default' : 'outline'}
              className={cn(isRoomy && 'h-14 w-full justify-start px-5 text-base sm:w-auto')}
            >
              <Link href={href}>
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {t(`actions.${label}`)}
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** For a parent: everything else as a plain list of links, each a line of 64 pixels. */
export function MoreLinks({ actions, t }: Props) {
  const titleId = useId();
  return (
    <nav aria-labelledby={titleId}>
      <h2 id={titleId} className="text-lg font-semibold leading-[1.625rem] text-foreground">
        {t('more')}
      </h2>
      <ul className="mt-2 divide-y divide-hairline border-y border-hairline">
        {actions.map(({ label, href, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-16 items-center gap-3 px-1 text-base font-medium text-foreground duration-press ease-standard hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-sunken text-muted-foreground">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 break-words">{t(`actions.${label}`)}</span>
              <ChevronRight
                className="h-5 w-5 shrink-0 text-muted-foreground rtl:rotate-180"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
