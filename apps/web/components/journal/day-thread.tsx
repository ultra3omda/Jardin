'use client';

import { MEAL_TEXTS, NAP_TEXTS, statusRoleOf } from '@ecole-saas/shared';
import {
  Camera,
  Droplet,
  Moon,
  Palette,
  PenLine,
  UserCheck,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';
import { MOOD_ICONS } from '@/components/journal/choices';
import {
  MEAL_PORTIONS,
  MEAL_SEGMENTS,
  MealGauge,
  NAP_HALF_HOURS,
  NapBar,
} from '@/components/journal/day-measures';
import { StatusChip } from '@/components/ui/status-chip';
import { WrittenText } from '@/components/ui/written-text';
import { canBeShown } from '@/lib/api/classroom';
import type { ChildMood, DailyLog } from '@/lib/api/journal';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

/** What the journal tells of the day of one child. */
export type DayOfChild = Pick<
  DailyLog,
  | 'studentName'
  | 'date'
  | 'meals'
  | 'nap'
  | 'mood'
  | 'bathroom'
  | 'activitiesNote'
  | 'generalNote'
  | 'photoUrl'
>;

export interface DayThreadProps {
  entry: DayOfChild;
  /** Whether the child was there, where the page knows it: the journal does not say. */
  presence?: AttendanceStatus;
  className?: string;
}

/** What is read at a station: 16 / 24, in ink. */
const SAID = 'text-base leading-6 text-foreground';

const isUsual = <Usual extends string>(
  usual: Record<Usual, unknown>,
  text: string,
): text is Usual => Object.hasOwn(usual, text);

/**
 * The thread of the day (design-system/klasso/MASTER.md § 7.4): the day of a child from top to
 * bottom as it happened, a line linking round stations. A station with nothing to tell is not
 * there. It only reads what the journal already holds: a usual meal draws a gauge, a usual nap
 * a bar, and anything typed in other words is shown as it was typed.
 */
export function DayThread({ entry, presence, className }: DayThreadProps) {
  const t = useTranslations('journal');
  const tStatus = useTranslations('rollCall.status');
  const { meals, nap, mood, bathroom, activitiesNote, generalNote } = entry;
  const hasPhoto = !!entry.photoUrl && canBeShown(entry.photoUrl);
  const isTold = [presence, meals, nap, mood, bathroom, activitiesNote, generalNote].some(Boolean);
  if (!isTold && !hasPhoto) return null;

  return (
    <ol aria-label={t('thread.title')} className={className}>
      {presence && (
        <Station kind="presence" icon={UserCheck} label={t('thread.presence')}>
          <StatusChip domain="attendance" value={presence} size="md">
            {tStatus(presence)}
          </StatusChip>
        </Station>
      )}
      {activitiesNote && (
        <Station kind="activities" icon={Palette} label={t('fields.activities')}>
          <WrittenText className={SAID}>{activitiesNote}</WrittenText>
        </Station>
      )}
      {meals && <Meal meal={meals} />}
      {nap && <Nap nap={nap} />}
      {/* A mood added to the database after this version of the site has no face and no word here. */}
      {mood && Object.hasOwn(MOOD_ICONS, mood) && <Mood mood={mood} />}
      {bathroom && (
        <Station kind="bathroom" icon={Droplet} label={t('fields.bathroom')}>
          <WrittenText className={SAID}>{bathroom}</WrittenText>
        </Station>
      )}
      {generalNote && (
        <Station kind="note" icon={PenLine} label={t('thread.note')}>
          <WrittenText className={SAID}>{generalNote}</WrittenText>
        </Station>
      )}
      {hasPhoto && <Photo entry={entry} />}
    </ol>
  );
}

interface StationProps {
  /** Which part of the day it is. */
  kind: string;
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}

/** One thing that happened: its round mark on the line, its name, and what is told of it. */
function Station({ kind, icon: Icon, label, children }: StationProps) {
  return (
    <li data-station={kind} className="group relative flex gap-3 pb-5 last:pb-0">
      {/* The line to the next station. `start` is the right-hand side in Arabic. */}
      <span
        data-line=""
        aria-hidden="true"
        className="absolute bottom-0 start-5 top-10 w-0.5 -translate-x-1/2 bg-hairline group-last:hidden rtl:translate-x-1/2"
      />
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-sunken text-muted-foreground">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm leading-5 text-muted-foreground">{label}</p>
        {children}
      </div>
    </li>
  );
}

/** A quantity: only a child who ate nothing is to watch, and nothing is ever in red. */
function Meal({ meal }: { meal: string }) {
  const t = useTranslations('journal');
  const label = t('fields.meals');
  if (!isUsual(MEAL_TEXTS, meal)) {
    return (
      <Station kind="meals" icon={Utensils} label={label}>
        <WrittenText className={SAID}>{meal}</WrittenText>
      </Station>
    );
  }
  const filled = MEAL_PORTIONS[meal];
  const sentence = t(`thread.meals.${MEAL_TEXTS[meal]}`);
  return (
    <Station kind="meals" icon={Utensils} label={label}>
      {filled === 0 ? (
        <StatusChip role="caution" size="md">
          {sentence}
        </StatusChip>
      ) : (
        <p className={SAID}>{sentence}</p>
      )}
      <MealGauge filled={filled} name={t('thread.mealGauge', { filled, total: MEAL_SEGMENTS })} />
    </Station>
  );
}

function Nap({ nap }: { nap: string }) {
  const t = useTranslations('journal');
  const label = t('fields.nap');
  if (!isUsual(NAP_TEXTS, nap)) {
    return (
      <Station kind="nap" icon={Moon} label={label}>
        <WrittenText className={SAID}>{nap}</WrittenText>
      </Station>
    );
  }
  const duration = t(`usual.${NAP_TEXTS[nap]}`);
  return (
    <Station kind="nap" icon={Moon} label={label}>
      <p className={SAID}>{t(`thread.naps.${NAP_TEXTS[nap]}`)}</p>
      <NapBar halfHours={NAP_HALF_HOURS[nap]} name={t('thread.napBar', { duration })} />
    </Station>
  );
}

/** A drawn face and a word. Only an upset or an unwell child takes the colour of a status. */
function Mood({ mood }: { mood: ChildMood }) {
  const t = useTranslations('journal');
  const meaning = statusRoleOf('mood', mood);
  const word = t(`moods.${mood}`);
  return (
    <Station kind="mood" icon={MOOD_ICONS[mood]} label={t('fields.mood')}>
      {meaning === 'caution' || meaning === 'negative' ? (
        <StatusChip domain="mood" value={mood} size="md">
          {word}
        </StatusChip>
      ) : (
        <p className={SAID}>{word}</p>
      )}
    </Station>
  );
}

function Photo({ entry: { photoUrl, studentName, date } }: { entry: DayOfChild }) {
  const t = useTranslations('journal');
  const { longDay } = useFormats();
  if (!photoUrl) return null;
  return (
    <Station kind="photo" icon={Camera} label={t('photo')}>
      {/* The full picture opens on its own, where it can be enlarged and kept. */}
      <a
        href={photoUrl}
        target="_blank"
        rel="noreferrer"
        className={cn(
          'block overflow-hidden rounded-lg border border-hairline ring-offset-background',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known */}
        <img
          src={photoUrl}
          alt={t('photoOf', { name: studentName, day: longDay(date) })}
          loading="lazy"
          className="aspect-[4/3] w-full bg-sunken object-cover"
        />
      </a>
    </Station>
  );
}
