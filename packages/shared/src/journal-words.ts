/**
 * The usual answers about the day of a child. A meal and a nap are free texts: they are stored
 * in these French words, whatever the language of the person who writes, and each app shows
 * them in the one of its reader.
 */
export const USUAL_MEALS = ['Tout mangé', 'La moitié', 'Un peu', "N'a pas mangé"] as const;
export const USUAL_NAPS = [
  "N'a pas dormi",
  '30 min',
  '1 h',
  '1 h 30',
  '2 h',
  'Plus de 2 h',
] as const;

export type UsualMeal = (typeof USUAL_MEALS)[number];
export type UsualNap = (typeof USUAL_NAPS)[number];

/** Which text of the apps says each of them: `journal.usual.ateAll`. */
export const MEAL_TEXTS = {
  'Tout mangé': 'ateAll',
  'La moitié': 'ateHalf',
  'Un peu': 'ateLittle',
  "N'a pas mangé": 'ateNothing',
} as const satisfies Record<UsualMeal, string>;
export const NAP_TEXTS = {
  "N'a pas dormi": 'noNap',
  '30 min': 'halfHour',
  '1 h': 'oneHour',
  '1 h 30': 'oneHourHalf',
  '2 h': 'twoHours',
  'Plus de 2 h': 'longer',
} as const satisfies Record<UsualNap, string>;
