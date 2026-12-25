import { currentSchoolYear } from '@ecole-saas/shared';
import type { PickerOption } from '@klasso/ui-mobile';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuthStore } from '@/lib/auth/store';
import i18n from '@/lib/i18n';
import { useMyClasses, type ClassSummary } from './classes';
import { useSchoolTimeZone } from './school-day';

const yearOf = ({ schoolYear }: ClassSummary): string => schoolYear ?? '';

/**
 * The classes in the order a picker shows them: those of the teacher, the other
 * classes of this year, then the past years. The classes of a year to come close
 * the list: they are only being prepared, and often bear the same names.
 * Within each group the order of the API stays, the latest year first.
 */
export function classOptions(
  classes: ClassSummary[],
  mine: ReadonlySet<string>,
  thisYear: string,
): PickerOption[] {
  const rankOf = (schoolClass: ClassSummary): number => {
    const year = yearOf(schoolClass);
    if (year === thisYear) return mine.has(schoolClass.id) ? 0 : 1;
    return year < thisYear ? 2 : 3;
  };
  const byRank = [0, 1, 2, 3].map((rank) => classes.filter((c) => rankOf(c) === rank));
  return byRank.flat().map((schoolClass) => ({
    value: schoolClass.id,
    label: schoolClass.name,
    hint: mine.has(schoolClass.id)
      ? i18n.t('classes.yours', { year: yearOf(schoolClass) })
      : yearOf(schoolClass),
  }));
}

/** The classes someone gives homework to: their own for a teacher, all for the direction. */
export function useTaughtClassChoices() {
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  const thisYear = currentSchoolYear(useSchoolTimeZone());
  const { data: classes, isLoading, isError, refetch } = useMyClasses(isTeacher);
  const options = useMemo(
    () => classOptions(classes ?? [], new Set(), thisYear),
    [classes, thisYear],
  );
  const current = classes?.filter((schoolClass) => yearOf(schoolClass) === thisYear) ?? [];

  return {
    options,
    /** The class of this year when there is but one: it needs no choosing. */
    onlyClassId: current.length === 1 ? (current[0]?.id ?? '') : '',
    isLoading,
    isError: isError && !classes,
    refetch,
  };
}

/** The classes to choose from in a classroom screen, and the one of the teacher. */
export function useClassChoices() {
  const isTeacher = useAuthStore((s) => s.user?.role) === 'TEACHER';
  const { language } = useTranslation().i18n;
  const thisYear = currentSchoolYear(useSchoolTimeZone());
  const all = useMyClasses();
  // Only puts the classes of the teacher first: when it fails, they are among the others.
  const own = useMyClasses(isTeacher);

  const { data: classes } = all;
  const mine = isTeacher ? own.data : undefined;
  const options = useMemo(
    () => classOptions(classes ?? [], new Set(mine?.map(({ id }) => id)), thisYear),
    // The words of the options are those of the language chosen.
    [classes, mine, thisYear, language],
  );

  return {
    options,
    /** Empty for the direction, and for a teacher without a class this year. */
    ownClassId: mine?.find((schoolClass) => yearOf(schoolClass) === thisYear)?.id ?? '',
    isLoading: all.isLoading || own.isLoading,
    isError: all.isError && !classes,
    refetch: all.refetch,
  };
}
