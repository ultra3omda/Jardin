import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { PickerOption } from '@klasso/ui-mobile';
import { useMyClasses, type ClassSummary } from '@/lib/api/classes';
import { classesToJoin, useCurrentSchoolYear } from '@/lib/school/class-years';
import { RemotePicker } from './remote-picker';

/** The value of a pupil who is in no class. */
export const WITHOUT_CLASS = '';

interface ClassPickerProps {
  value: string;
  onChange: (classId: string) => void;
  /** The class the pupil is in already: offered even once its year is over. */
  presentId?: string | null;
  /** Lets the pupil be in no class. */
  canBeEmpty?: boolean;
  error?: string;
}

/** Chooses the class of a pupil. The same name comes back every year, so the year is told. */
export function ClassPicker({ presentId, canBeEmpty, ...field }: ClassPickerProps) {
  const { t } = useTranslation();
  const noClass = canBeEmpty ? t('children.noClass') : undefined;
  const currentYear = useCurrentSchoolYear();
  const classes = useMyClasses(false);
  const options = useMemo(
    () => optionsOf(classes.data ?? [], currentYear, { presentId, noClass }),
    [classes.data, currentYear, presentId, noClass],
  );

  return (
    <RemotePicker
      {...field}
      label={t('fields.class')}
      required={!canBeEmpty}
      source={classes}
      options={options}
      placeholder={t('fields.chooseClass')}
      emptyPlaceholder={noClass ?? t('fields.noClass')}
      emptyText={t('fields.noClassFound')}
      loadError={t('fields.classesNotLoaded')}
    />
  );
}

interface OtherChoices {
  presentId?: string | null;
  /** How being in no class is said, when it can be chosen. */
  noClass?: string;
}

function optionsOf(
  classes: readonly ClassSummary[],
  currentYear: string,
  { presentId, noClass }: OtherChoices,
): PickerOption[] {
  if (classes.length === 0) return [];
  const offered = classesToJoin(classes, currentYear);
  const present = classes.filter(({ id }) => id === presentId && !offered.some((c) => c.id === id));
  return [
    ...(noClass ? [{ value: WITHOUT_CLASS, label: noClass }] : []),
    ...[...offered, ...present].map(({ id, name, level, schoolYear }) => ({
      value: id,
      label: `${name}, ${schoolYear}`,
      hint: level,
    })),
  ];
}
