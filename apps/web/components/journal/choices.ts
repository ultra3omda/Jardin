'use client';

import { MEAL_TEXTS, NAP_TEXTS } from '@ecole-saas/shared';
import { Frown, Laugh, Meh, Smile, Thermometer, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { ChildMood } from '@/lib/api/journal';

/** The face drawn for each mood. It goes with its word: an emoji changes from a phone to the next. */
export const MOOD_ICONS: Record<ChildMood, LucideIcon> = {
  HAPPY: Laugh,
  CALM: Smile,
  TIRED: Meh,
  UPSET: Frown,
  SICK: Thermometer,
};

export type UsualField = 'meals' | 'nap' | 'mood';
/** By what is stored, in the words of the reader. */
export type UsualAnswers = ReadonlyMap<string, string>;

type Entries<T extends object> = [keyof T, T[keyof T]][];
const entriesOf = <T extends object>(record: T) => Object.entries(record) as Entries<T>;

/**
 * The usual answers, the same in the form, in the grid of a class and on the cards. A meal and a
 * nap are free texts: anything else can be written too, and is shown as it was typed.
 */
export function useUsualAnswers(): Record<UsualField, UsualAnswers> {
  const t = useTranslations('journal');
  return useMemo(
    () => ({
      meals: new Map(entriesOf(MEAL_TEXTS).map(([meal, name]) => [meal, t(`usual.${name}`)])),
      nap: new Map(entriesOf(NAP_TEXTS).map(([nap, name]) => [nap, t(`usual.${name}`)])),
      mood: new Map(entriesOf(MOOD_ICONS).map(([mood]) => [mood, t(`moods.${mood}`)])),
    }),
    [t],
  );
}

/** What a stored answer reads as. */
export function wordsOf(usual: UsualAnswers, stored: string): string {
  return usual.get(stored) ?? stored;
}

/** What to store for what was typed or chosen in the words of the reader. */
export function storedOf(usual: UsualAnswers, typed: string): string {
  const same = [...usual].find(([, words]) => words === typed.trim());
  return same ? same[0] : typed;
}
