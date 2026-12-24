'use client';

import { MEAL_TEXTS, NAP_TEXTS } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import type { ChildMood } from '@/lib/api/journal';

export const MOODS: Record<ChildMood, { emoji: string; tone: string }> = {
  HAPPY: { emoji: '😄', tone: 'bg-green-100 text-green-800' },
  CALM: { emoji: '🙂', tone: 'bg-blue-100 text-blue-800' },
  TIRED: { emoji: '😴', tone: 'bg-slate-100 text-slate-700' },
  UPSET: { emoji: '😔', tone: 'bg-orange-100 text-orange-800' },
  SICK: { emoji: '🤒', tone: 'bg-red-100 text-red-800' },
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
      mood: new Map(
        entriesOf(MOODS).map(([mood, { emoji }]) => [mood, `${emoji} ${t(`moods.${mood}`)}`]),
      ),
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
