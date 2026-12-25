'use client';

import {
  DEFAULT_TIME_ZONE,
  currentSchoolYear,
  formatDateTimeIn,
  isoDateIn,
} from '@ecole-saas/shared';
import { useMemo } from 'react';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { TextsOf } from '@/lib/i18n/texts-of';
import { useResource } from '@/lib/hooks/use-resource';
import { listClasses, type ListClassesResponse, type SchoolClass } from './classes';
import { apiGet } from './http';

/** What the screens of the classroom share: the clock of the school, and its classes. */

export function useSchoolTimeZone(): string {
  return useAuthStore((s) => s.tenant?.timezone) ?? DEFAULT_TIME_ZONE;
}

/** A calendar day (`YYYY-MM-DD`) as people write it. It has no hour, hence no time zone. */
export function formatDay(day: string, dateStyle?: 'full'): string {
  const midnight = new Date(`${day.slice(0, 10)}T00:00:00Z`);
  return midnight.toLocaleDateString('fr-FR', { timeZone: 'UTC', dateStyle });
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day (`YYYY-MM-DD`) that comes `count` days after another one. */
export function dayAfter(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);
}

/** An instant as the value of a `datetime-local` field, on the clock of the school. */
export function localDateTimeIn(timeZone: string, at: string): string {
  const instant = new Date(at);
  const time = formatDateTimeIn(timeZone, instant, 'fr', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return `${isoDateIn(timeZone, instant)}T${time}`;
}

/** Until the storage has a public address, a photo is stored under a name no browser can open. */
export function canBeShown(photoUrl: string): boolean {
  return /^https?:\/\//.test(photoUrl);
}

export interface ClassGroup {
  label: string;
  classes: Pick<SchoolClass, 'id' | 'name'>[];
}

/**
 * The classes in the order a picker shows them: those of the teacher, the other
 * classes of this year, then the past years. The classes of a year to come close
 * the list: they are only being prepared, and often bear the same names.
 */
export function groupClasses(
  classes: SchoolClass[],
  mine: ReadonlySet<string>,
  thisYear: string,
  t: TextsOf<'classes'>,
): ClassGroup[] {
  const ofYear = (year: string) => classes.filter((c) => c.schoolYear === year);
  const otherYears = [...new Set(classes.map((c) => c.schoolYear))]
    .filter((year) => year !== thisYear)
    .sort();
  const past = otherYears.filter((year) => year < thisYear).reverse();
  const toCome = otherYears.filter((year) => year > thisYear);

  return [
    { label: t('mine'), classes: ofYear(thisYear).filter((c) => mine.has(c.id)) },
    {
      label: t('ofYear', { year: thisYear }),
      classes: ofYear(thisYear).filter((c) => !mine.has(c.id)),
    },
    ...[...past, ...toCome].map((year) => ({
      label: t('ofYear', { year }),
      // A closed list shows the name alone, which is the same from one year to the next.
      classes: ofYear(year).map(({ id, name }) => ({ id, name: `${name} (${year})` })),
    })),
  ].filter((group) => group.classes.length > 0);
}

/**
 * The groups, with the class something already belongs to even when it is not one of them: it
 * then stands first, under a `label` such as « Classe actuelle ».
 */
export function withClass(
  groups: ClassGroup[],
  label: string,
  id: string | null | undefined,
  name: string | null | undefined,
): ClassGroup[] {
  if (!id || !name) return groups;
  if (groups.some(({ classes }) => classes.some((schoolClass) => schoolClass.id === id))) {
    return groups;
  }
  return [{ label, classes: [{ id, name }] }, ...groups];
}

export interface ClassChoices {
  groups: ClassGroup[];
  /** The class to open on: one of the teacher's own, else the first of this year. */
  defaultClassId: string | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
}

const NONE: ReadonlySet<string> = new Set();

/** The classes someone gives homework to: their own for a teacher, all for the direction. */
export function useTaughtClasses(): ClassChoices {
  const t = useSchoolTexts('classes');
  const userId = useAuthStore((s) => s.user?.id);
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  const thisYear = currentSchoolYear(useSchoolTimeZone());
  const all = useAllClasses(userId, !isTeacher);
  const mine = useOwnClasses(userId, isTeacher);

  const { data, isLoading, isError, error, refetch } = isTeacher ? mine : all;
  const groups = useMemo(
    () => groupClasses(data?.items ?? [], NONE, thisYear, t),
    [data, thisYear, t],
  );
  return {
    groups,
    defaultClassId: groups[0]?.classes[0]?.id,
    isLoading,
    isError: isError && !data,
    error,
    refetch,
  };
}

function useAllClasses(userId: string | undefined, enabled = true) {
  return useResource(['classes', 'choices', userId], (token) => listClasses(token), { enabled });
}

function useOwnClasses(userId: string | undefined, enabled: boolean) {
  return useResource(
    ['classes', 'choices', userId, 'mine'],
    (token) => apiGet<ListClassesResponse>('/api/classes?mine=true', token),
    { enabled },
  );
}

/** The classes to choose from in a classroom screen. */
export function useClassChoices(): ClassChoices {
  const t = useSchoolTexts('classes');
  const userId = useAuthStore((s) => s.user?.id);
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  const timeZone = useSchoolTimeZone();
  const { data, isLoading, isError, error, refetch } = useAllClasses(userId);
  // Only puts them first: when it fails, the teacher finds them among the others.
  const mine = useOwnClasses(userId, isTeacher);

  const thisYear = currentSchoolYear(timeZone);
  const groups = useMemo(
    () =>
      groupClasses(
        data?.items ?? [],
        new Set(mine.data?.items.map((schoolClass) => schoolClass.id)),
        thisYear,
        t,
      ),
    [data, mine.data, thisYear, t],
  );

  return {
    groups,
    defaultClassId: groups[0]?.classes[0]?.id,
    isLoading: isLoading || mine.isLoading,
    isError: isError && !data,
    error,
    refetch,
  };
}
