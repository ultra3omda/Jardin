'use client';

import { useTranslations, type Messages, type NamespaceKeys, type NestedKeyOf } from 'next-intl';
import { useMemo } from 'react';

import { useAuthStore } from '@/lib/auth/use-auth-store';

import type { TextsOf } from './texts-of';

type Values = Record<string, unknown>;
type Say = (key: string, values?: Values) => unknown;
type AnyTexts = Say & { rich: Say; markup: Say };

/**
 * `useTranslations`, for texts that differ in a kindergarten: its « élèves » are « enfants », its
 * « classes » are « groupes ». Such a text holds both sentences, because the words around change
 * too: `{schoolType, select, kindergarten {Nouveau groupe} other {Nouvelle classe}}`.
 */
export function useSchoolTexts<Part extends NamespaceKeys<Messages, NestedKeyOf<Messages>>>(
  part: Part,
): TextsOf<Part> {
  const t = useTranslations(part) as unknown as AnyTexts;
  const isKindergarten = useAuthStore((s) => s.tenant?.type === 'KINDERGARTEN');

  return useMemo(() => {
    const schoolType = isKindergarten ? 'kindergarten' : 'other';
    const inThisSchool =
      (say: Say): Say =>
      (key, values) =>
        say(key, { schoolType, ...values });
    return Object.assign(inThisSchool(t), t, {
      rich: inThisSchool(t.rich),
      markup: inThisSchool(t.markup),
    }) as unknown as TextsOf<Part>;
  }, [t, isKindergarten]);
}
