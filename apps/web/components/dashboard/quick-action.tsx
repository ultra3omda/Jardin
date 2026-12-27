import { ChevronRight } from 'lucide-react';
import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { Link } from '@/i18n/routing';
import type { ActionConfig } from '@/lib/dashboard/config';
import type { HomeWords } from '@/lib/dashboard/use-home-words';
import { cn } from '@/lib/utils';

import { LookMark } from './look-mark';

interface Props {
  actions: ActionConfig[];
  t: HomeWords['t'];
}

/** Side by side as soon as there is room; the four of a role fill the line of a wide screen. */
const TILE = 'w-full gap-3 px-3 py-2 text-base font-medium';
const TILES = 'grid gap-3 sm:gap-4 sm:grid-cols-2';
/** The last of an odd number takes the whole of its line, where tiles stand two by two. */
const LAST_ALONE = 'sm:max-xl:last:odd:col-span-2';

/**
 * The shortcuts of the first screen: one tile for each, with the sign and the tint of what it
 * opens. The one thing a role comes to do (`isMain`) is the only filled button of the screen.
 */
export function Shortcuts({ actions, t }: Props) {
  return (
    <nav aria-label={t('shortcuts')}>
      <ul className={cn(TILES, actions.length > 4 ? 'xl:grid-cols-5' : 'xl:grid-cols-4')}>
        {actions.map(({ label, href, icon: Icon, tint, isMain }) => (
          <li key={href} className={LAST_ALONE}>
            {isMain ? (
              <Button
                asChild
                className={cn(TILE, 'h-full min-h-16 justify-start whitespace-normal text-start')}
              >
                <Link href={href}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  {t(`actions.${label}`)}
                </Link>
              </Button>
            ) : (
              <Surface asChild interactive padding="none">
                <Link href={href} className={cn(TILE, 'flex h-full min-h-16 items-center')}>
                  <LookMark look={{ icon: Icon, tint }} />
                  <span className="min-w-0 break-words">{t(`actions.${label}`)}</span>
                </Link>
              </Surface>
            )}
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
      <ul className="mt-3 divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-card">
        {actions.map(({ label, href, icon, tint }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-16 items-center gap-3 px-3 text-base font-medium text-foreground duration-press ease-standard hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors"
            >
              <LookMark look={{ icon, tint }} />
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
