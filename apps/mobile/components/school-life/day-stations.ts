import {
  MEAL_TEXTS,
  NAP_TEXTS,
  statusRoleOf,
  type UsualMeal,
  type UsualNap,
} from '@ecole-saas/shared';
import type { TFunction } from 'i18next';

import type { IconName, StatusRole } from '@klasso/ui-mobile';
import type { AttendanceStatus } from '@/lib/api/attendance';
import type { ChildMood, DailyLogEntry } from '@/lib/api/journal';
import { isWebAddress } from './web-address';

/** What a day is made of, in the order it happens. */
export type StationName =
  | 'presence'
  | 'activities'
  | 'meals'
  | 'nap'
  | 'mood'
  | 'bathroom'
  | 'note'
  | 'photo'
  /** Where a school gives marks: where the pupil stands. */
  | 'average';

/** What the thread reads of an entry of the journal: nothing else is asked from the API. */
export type DayTold = Pick<
  DailyLogEntry,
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

export interface Station {
  name: StationName;
  icon: IconName;
  /** What the station is about: said to a screen reader, and written above a free text. */
  title: string;
  /** What happened, in whole words. Empty for a photo, which shows it. */
  words: string;
  /** The words alone do not say what they are about: the title is written above them. */
  isTitled?: boolean;
  /** Only what asks for attention takes a colour. A meal and a nap are never « needs an action ». */
  role?: ToSee;
  /** A usual meal: how many segments of the gauge are filled. */
  gauge?: number;
  /** A usual nap: its share of the longest one. */
  bar?: number;
  photoUrl?: string;
}

/** The two meanings a station may take: « to watch » and « needs an action ». */
type ToSee = Extract<StatusRole, 'caution' | 'negative'>;

/** Being there, being calm are the usual: only what is to be seen is pointed at. */
const toSee = (role: StatusRole): ToSee | undefined =>
  role === 'caution' || role === 'negative' ? role : undefined;

export const GAUGE_SEGMENTS = 4;

const SEGMENTS_EATEN: Record<UsualMeal, number> = {
  'Tout mangé': 4,
  'La moitié': 2,
  'Un peu': 1,
  "N'a pas mangé": 0,
};

/** « Plus de 2 h » fills the bar. */
const LONGEST_NAP_MIN = 150;

const MINUTES_SLEPT: Record<UsualNap, number> = {
  "N'a pas dormi": 0,
  '30 min': 30,
  '1 h': 60,
  '1 h 30': 90,
  '2 h': 120,
  'Plus de 2 h': LONGEST_NAP_MIN,
};

export const MOOD_ICONS: Record<ChildMood, IconName> = {
  HAPPY: 'smile',
  CALM: 'leaf',
  TIRED: 'bed',
  UPSET: 'frown',
  SICK: 'thermometer',
};

/** The moods that take a colour (pages/cahier-de-liaison.md): the others are told in ink. */
const MOODS_TO_SEE: ChildMood[] = ['UPSET', 'SICK'];

/**
 * Whether a table has this very entry. `in` would also find what every object inherits: a meal
 * typed « constructor » would be taken for a usual one. (`Object.hasOwn`, which the site uses,
 * is not among the functions this app is compiled for.)
 */
const has = (table: object, entry: string): boolean =>
  Object.prototype.hasOwnProperty.call(table, entry);

const isUsualMeal = (meals: string): meals is UsualMeal => has(MEAL_TEXTS, meals);
const isUsualNap = (nap: string): nap is UsualNap => has(NAP_TEXTS, nap);
/** A mood this version of the app knows: another is shown as it is stored. */
export const isKnownMood = (mood: string): mood is ChildMood => has(MOOD_ICONS, mood);

/** How a child was marked at the register: the station a day opens on. */
export function presenceStation(presence: AttendanceStatus, t: TFunction): Station {
  const isAway = presence === 'ABSENT';
  return {
    name: 'presence',
    // A tick says « was there »: an excused child gets the dash of what has no follow-up.
    icon: isAway ? 'alert' : presence === 'EXCUSED' ? 'minus' : 'check',
    title: t('journal.presence'),
    words: isAway ? t('journal.absentToday') : t(`rollCall.status.${presence}`),
    role: toSee(statusRoleOf('attendance', presence)),
  };
}

function mealOf(meals: string, t: TFunction): Station {
  const title = t('journal.fields.meals');
  if (!isUsualMeal(meals))
    return { name: 'meals', icon: 'meal', title, words: meals, isTitled: true };
  const gauge = SEGMENTS_EATEN[meals];
  return {
    name: 'meals',
    icon: 'meal',
    title,
    words: t(`journal.told.${MEAL_TEXTS[meals]}`),
    gauge,
    role: gauge === 0 ? 'caution' : undefined,
  };
}

function napOf(nap: string, t: TFunction): Station {
  const title = t('journal.fields.nap');
  if (!isUsualNap(nap)) return { name: 'nap', icon: 'moon', title, words: nap, isTitled: true };
  return {
    name: 'nap',
    icon: 'moon',
    title,
    words: t(`journal.told.${NAP_TEXTS[nap]}`),
    bar: MINUTES_SLEPT[nap] / LONGEST_NAP_MIN,
  };
}

function moodOf(mood: ChildMood, t: TFunction): Station {
  return {
    name: 'mood',
    // A mood the app does not know keeps its word, without the face of another.
    icon: isKnownMood(mood) ? MOOD_ICONS[mood] : 'info',
    title: t('journal.fields.mood'),
    words: t(`journal.moods.${mood}`, { defaultValue: mood }),
    role: MOODS_TO_SEE.includes(mood) ? toSee(statusRoleOf('mood', mood)) : undefined,
  };
}

const written = (name: StationName, icon: IconName, title: string, words: string): Station => ({
  name,
  icon,
  title,
  words,
  isTitled: true,
});

/**
 * The stations of a day, from the arrival to the photo. What nobody wrote gives no station.
 * It only reads what the journal already holds: a usual answer is recognised by its stored words.
 */
export function stationsOf(
  entry: DayTold,
  presence: AttendanceStatus | null | undefined,
  t: TFunction,
): Station[] {
  const { activitiesNote, meals, nap, mood, bathroom, generalNote, photoUrl } = entry;
  return [
    presence ? presenceStation(presence, t) : null,
    activitiesNote
      ? written('activities', 'palette', t('journal.fields.activities'), activitiesNote)
      : null,
    meals ? mealOf(meals, t) : null,
    nap ? napOf(nap, t) : null,
    mood ? moodOf(mood, t) : null,
    bathroom ? written('bathroom', 'drop', t('journal.fields.bathroom'), bathroom) : null,
    generalNote ? written('note', 'note', t('journal.fields.note'), generalNote) : null,
    photoUrl && isWebAddress(photoUrl)
      ? {
          name: 'photo' as const,
          icon: 'photo' as const,
          title: t('journal.photo'),
          words: '',
          photoUrl,
        }
      : null,
  ].filter((station): station is Station => station !== null);
}
