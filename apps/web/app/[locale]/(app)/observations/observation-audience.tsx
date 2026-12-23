'use client';

import { useFormContext } from 'react-hook-form';

import { ClassSelect } from '@/components/attendance/class-select';
import { ChoicesNotLoaded } from '@/components/crud/choices-not-loaded';
import { StudentPicker } from '@/components/pickers/student-picker';
import { StudentMultiSelect } from '@/components/students/student-multi-select';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useClassChoices } from '@/lib/api/classroom';
import { useStudentDirectory } from '@/lib/api/student-directory';
import { cn } from '@/lib/utils';
import type { NewObservationValues } from '@/lib/validation/observations.schemas';
import { FIELD_CLASS } from './observation-fields';

const MODES = [
  { isGroup: false, label: 'Un élève' },
  { isGroup: true, label: 'Plusieurs élèves' },
];

/** Whom a new observation is about: one pupil, or several of a class. */
export function ObservationAudience() {
  const { control, watch, setValue, clearErrors } = useFormContext<NewObservationValues>();
  const chosen = watch('isGroup');
  return (
    <>
      <div role="group" aria-label="Pour" className="inline-flex rounded-md border p-0.5 text-sm">
        {MODES.map(({ isGroup, label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={isGroup === chosen}
            onClick={() => {
              setValue('isGroup', isGroup);
              clearErrors(['studentId', 'classId', 'studentIds']);
            }}
            className={cn(
              'rounded px-3 py-1.5 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isGroup === chosen
                ? 'bg-navy-700 text-white'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {chosen ? (
        <GroupFields />
      ) : (
        <FormField
          control={control}
          name="studentId"
          render={({ field: { value, onChange, ref } }) => (
            <FormItem required>
              <FormLabel>Élève</FormLabel>
              <FormControl>
                <StudentPicker ref={ref} value={value} onChange={onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </>
  );
}

/** A class, whose pupils are all ticked to begin with. */
function GroupFields() {
  const { control, watch, setValue } = useFormContext<NewObservationValues>();
  const classes = useClassChoices();
  const directory = useStudentDirectory();
  const classId = watch('classId');
  const pupilsOf = (id: string) => (directory.data ?? []).filter((pupil) => pupil.classId === id);

  function chooseClass(id: string) {
    setValue('classId', id, { shouldValidate: true });
    setValue(
      'studentIds',
      pupilsOf(id).map((pupil) => pupil.id),
    );
  }

  return (
    <>
      <FormField
        control={control}
        name="classId"
        render={({ field: { value, ref } }) => (
          <FormItem required>
            <FormLabel>Classe</FormLabel>
            <FormControl>
              <ClassSelect
                ref={ref}
                className={FIELD_CLASS}
                groups={classes.groups}
                noClass="Choisir une classe…"
                value={value}
                onChange={chooseClass}
                // Chosen before the pupils are known, a class would look empty.
                disabled={!directory.data}
              />
            </FormControl>
            {classes.isError && (
              <ChoicesNotLoaded
                message="Les classes n'ont pas pu être chargées."
                onRetry={classes.refetch}
              />
            )}
            {directory.isError && !directory.data && (
              <ChoicesNotLoaded
                message="Les élèves n'ont pas pu être chargés."
                onRetry={directory.refetch}
              />
            )}
            <FormMessage />
          </FormItem>
        )}
      />
      {classId && (
        <FormField
          control={control}
          name="studentIds"
          render={({ field: { value, onChange } }) => (
            <FormItem>
              <StudentMultiSelect
                students={pupilsOf(classId)}
                value={value}
                onChange={onChange}
                emptyHint="Aucun élève dans cette classe."
              />
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </>
  );
}
