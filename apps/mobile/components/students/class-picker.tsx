import { useMemo } from 'react';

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
  const currentYear = useCurrentSchoolYear();
  const classes = useMyClasses(false);
  const options = useMemo(
    () => optionsOf(classes.data ?? [], currentYear, { presentId, canBeEmpty }),
    [classes.data, currentYear, presentId, canBeEmpty],
  );

  return (
    <RemotePicker
      {...field}
      label="Classe"
      required={!canBeEmpty}
      source={classes}
      options={options}
      placeholder="Choisir une classe…"
      emptyPlaceholder={canBeEmpty ? 'Sans classe' : 'Aucune classe'}
      emptyText="Aucune classe ne correspond."
      loadError="Impossible de charger les classes."
    />
  );
}

function optionsOf(
  classes: readonly ClassSummary[],
  currentYear: string,
  { presentId, canBeEmpty }: Pick<ClassPickerProps, 'presentId' | 'canBeEmpty'>,
): PickerOption[] {
  if (classes.length === 0) return [];
  const offered = classesToJoin(classes, currentYear);
  const present = classes.filter(({ id }) => id === presentId && !offered.some((c) => c.id === id));
  return [
    ...(canBeEmpty ? [{ value: WITHOUT_CLASS, label: 'Sans classe' }] : []),
    ...[...offered, ...present].map(({ id, name, level, schoolYear }) => ({
      value: id,
      label: `${name}, ${schoolYear}`,
      hint: level,
    })),
  ];
}
