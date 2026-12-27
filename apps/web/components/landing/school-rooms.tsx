'use client';

import { useTranslations } from 'next-intl';
import {
  forwardRef,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';

import { illustrationFiles } from '@/lib/illustrations/catalogue';
import { tabAfterKey } from '@/lib/ui/tab-keys';
import { cn } from '@/lib/utils';

import { MODULE_ICONS } from './modules';
import { ROOMS, roomAt, type Room } from './rooms';

const WIDE = illustrationFiles('ecole-coupe');
const TALL = illustrationFiles('ecole-coupe-haut');
/** Beyond this width the school is drawn wide; below, upright, with one room above the other. */
const WIDE_SCREEN = '(min-width: 640px)';
/** A phone has three pixels for one: told less than its width, it takes the lighter file. */
const TALL_SIZES = '266px';
const WIDE_SIZES = '(min-width: 1280px) 1216px, 100vw';

/** The place that was touched, in hundredths of the picture, and which of the two it is. */
function placeOf({ clientX, clientY, currentTarget }: MouseEvent<HTMLElement>) {
  const { left, top, width, height } = currentTarget.getBoundingClientRect();
  const place = [((clientX - left) / width) * 100, ((clientY - top) / height) * 100] as const;
  const ratio = width / height;
  return { place, ratio, drawing: ratio > 1 ? ('wide' as const) : ('tall' as const) };
}

/**
 * The school seen with its front wall taken away. Each room carries the mark of what Klasso
 * looks after there; one is always chosen, and its two lines are read on the ground in front.
 * The picture is the same in every language, so its marks keep their side in Arabic.
 */
export function SchoolRooms() {
  const t = useTranslations('landing.hero.rooms');
  const id = useId();
  const marks = useRef<(HTMLButtonElement | null)[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState(0);

  function choose(place: number) {
    setChosen(place);
    // On a phone the answer is under the picture, sometimes below the screen.
    panel.current?.scrollIntoView({ block: 'nearest' });
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const position = { index: chosen, count: ROOMS.length, isRightToLeft: false };
    const next = tabAfterKey(event.key, position);
    if (next === null) return;
    event.preventDefault();
    marks.current[next]?.focus();
    choose(next);
  }

  function onTouchPicture(event: MouseEvent<HTMLElement>) {
    const { place, drawing, ratio } = placeOf(event);
    choose(roomAt(place, drawing, ratio));
  }

  return (
    <div className="landing-arrival relative">
      <div className="relative" dir="ltr">
        <SchoolPicture alt={t('picture')} onClick={onTouchPicture} />
        <div role="tablist" aria-label={t('label')} onKeyDown={onKeyDown}>
          {ROOMS.map((room, place) => (
            <RoomMark
              key={room.module}
              ref={(mark) => {
                marks.current[place] = mark;
              }}
              id={id}
              room={room}
              isChosen={place === chosen}
              onChoose={() => choose(place)}
            />
          ))}
        </div>
      </div>
      <RoomPanel ref={panel} id={id} room={ROOMS[chosen] ?? ROOMS[0]} />
      <p className="mt-3 text-center text-sm text-muted-foreground xl:sr-only">{t('hint')}</p>
    </div>
  );
}

interface SchoolPictureProps {
  alt: string;
  /** For a finger or a mouse, which aim at the room; the keyboard goes from mark to mark. */
  onClick: (event: MouseEvent<HTMLElement>) => void;
}

function SchoolPicture({ alt, onClick }: SchoolPictureProps) {
  return (
    <picture>
      <source media={WIDE_SCREEN} srcSet={WIDE.srcSet} sizes={WIDE_SIZES} />
      {/* As for every drawing: shipped at its final sizes, and the browser chooses. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={TALL.src}
        srcSet={TALL.srcSet}
        sizes={TALL_SIZES}
        alt={alt}
        loading="eager"
        draggable={false}
        onClick={onClick}
        className="school-picture w-full cursor-pointer select-none"
      />
    </picture>
  );
}

interface RoomMarkProps {
  id: string;
  room: Room;
  isChosen: boolean;
  onChoose: () => void;
}

const RoomMark = forwardRef<HTMLButtonElement, RoomMarkProps>(function RoomMark(
  { id, room: { module, wide, tall }, isChosen, onChoose },
  ref,
) {
  const tModules = useTranslations('landing.modules.items');
  const Icon = MODULE_ICONS[module];
  const place = {
    '--wide-x': `${wide[0]}%`,
    '--wide-y': `${wide[1]}%`,
    '--tall-x': `${tall[0]}%`,
    '--tall-y': `${tall[1]}%`,
  } as CSSProperties;
  return (
    <button
      ref={ref}
      id={`${id}-${module}`}
      type="button"
      role="tab"
      aria-selected={isChosen}
      aria-controls={`${id}-room`}
      tabIndex={isChosen ? 0 : -1}
      onClick={onChoose}
      style={place}
      className={cn(
        'room-mark absolute flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border-2 border-card text-sm font-semibold shadow-floating duration-press ease-standard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors xl:px-3.5',
        isChosen
          ? 'z-10 bg-primary text-primary-foreground'
          : 'bg-card text-foreground hover:text-primary',
      )}
    >
      <Icon className="h-5 w-5 flex-none" aria-hidden="true" />
      <span className="sr-only xl:not-sr-only xl:whitespace-nowrap">
        {tModules(`${module}.name`)}
      </span>
    </button>
  );
});

/** What Klasso does in the chosen room: the words of the list of modules, further down. */
const RoomPanel = forwardRef<HTMLDivElement, { id: string; room: Room }>(function RoomPanel(
  { id, room: { module } },
  ref,
) {
  const tModules = useTranslations('landing.modules.items');
  const Icon = MODULE_ICONS[module];
  return (
    <div
      ref={ref}
      role="tabpanel"
      id={`${id}-room`}
      aria-labelledby={`${id}-${module}`}
      tabIndex={0}
      className="mx-auto mt-4 flex max-w-xl scroll-mb-6 items-start gap-4 rounded-2xl border border-hairline bg-card p-4 shadow-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-5 xl:absolute xl:inset-x-0 xl:-bottom-6 xl:mt-0"
    >
      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-foreground">{tModules(`${module}.name`)}</p>
        <p className="mt-0.5 leading-relaxed text-muted-foreground">
          {tModules(`${module}.description`)}
        </p>
      </div>
    </div>
  );
});
