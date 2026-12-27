import { ChevronRight } from 'lucide-react';
import { useId } from 'react';

import { PictoArch } from '@/components/pictos/arch';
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

/** Upright, its sign over its words: a tile is found by its picture. */
const TILE =
  'flex h-full min-h-16 w-full flex-col items-start justify-between gap-3 rounded-2xl p-4 text-start text-base font-medium leading-5';
/** The last of an odd number takes the whole of its line, where tiles stand two by two. */
const LAST_ALONE = 'max-md:last:odd:col-span-2';
/** A fifth one under a line of four takes that line, before there is room for five. */
const FIFTH_ALONE = 'md:max-xl:last:col-span-full';
const LAST_ALONE_BESIDE = 'xl:last:odd:col-span-2';
/** Two on a third of the page: « announcement » is only whole with less room around it. */
const TILE_BESIDE = 'xl:px-3';

interface ShortcutsProps extends Props {
  /** Beside another block of a wide screen, there is only room for two tiles on a line. */
  isBeside?: boolean;
}

/**
 * The shortcuts of the first screen: one tile for each, with the sign and the tint of what it
 * opens. The one thing a role comes to do (`isMain`) is the only filled button of the screen.
 */
export function Shortcuts({ actions, t, isBeside = false }: ShortcutsProps) {
  const isFive = actions.length === 5;
  const wide = isBeside ? 'xl:grid-cols-2' : isFive && 'xl:grid-cols-5';
  return (
    <nav aria-label={t('shortcuts')} className="h-full">
      <ul className={cn('grid h-full grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4', wide)}>
        {actions.map(({ label, href, picto, tint, isMain }) => (
          <li
            key={href}
            className={cn(LAST_ALONE, isFive && FIFTH_ALONE, isBeside && LAST_ALONE_BESIDE)}
          >
            {isMain ? (
              <Button asChild className={cn(TILE, 'whitespace-normal', isBeside && TILE_BESIDE)}>
                <Link href={href}>
                  <PictoArch picto={picto} tint="bg-card" />
                  {t(`actions.${label}`)}
                </Link>
              </Button>
            ) : (
              <Surface asChild interactive padding="none">
                <Link href={href} className={cn(TILE, isBeside && TILE_BESIDE)}>
                  <LookMark look={{ picto, tint }} />
                  <span className="min-w-0 max-w-full break-words">{t(`actions.${label}`)}</span>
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
      <ul className="mt-3 divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-card">
        {actions.map(({ label, href, picto, tint }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-16 items-center gap-3 px-3 text-base font-medium text-foreground duration-press ease-standard hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors"
            >
              <LookMark look={{ picto, tint }} />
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
