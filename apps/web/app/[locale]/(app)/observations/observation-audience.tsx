'use client';

import { useFormContext } from 'react-hook-form';

import { ClassSelect } from '@/components/attendance/class-select';
import { ChoicesNotLoaded } from '@/components/crud/choices-not-loaded';
import { StudentPicker } from '@/components/pickers/student-picker';
import { StudentMultiSelect } from '@/components/students/student-multi-select';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useClassChoices } from '@/lib/api/classroom';
import { useStudentDirectory } from '@/lib/api/student-directory';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';
import type { NewObservationValues } from '@/lib/validation/observations.schemas';

const MODES = [
  { isGroup: false, label: 'one' },
  { isGroup: true, label: 'several' },
] as const;

/** Whom a new observation is about: one pupil, or several of a class. */
export function ObservationAudience() {
  const t = useSchoolTexts('observations');
  const tField = useSchoolTexts('fields');
  const { control, watch, setValue, clearErrors } = useFormContext<NewObservationValues>();
  const chosen = watch('isGroup');
  return (
    <>
      <div
        role="group"
        aria-label={t('about')}
        className="flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg bg-sunken p-1 text-sm"
      >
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
              'min-h-11 rounded-md px-3 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              isGroup === chosen
                ? 'bg-card text-foreground shadow-raised'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(label)}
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
              <FormLabel>{tField('student')}</FormLabel>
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
  const tClasses = useSchoolTexts('classes');
  const tField = useSchoolTexts('fields');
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
            <FormLabel>{tField('class')}</FormLabel>
            <FormControl>
              <ClassSelect
                ref={ref}
                className={SELECT_CLASS}
                groups={classes.groups}
                noClass={tClasses('choose')}
                value={value}
                onChange={chooseClass}
                // Chosen before the pupils are known, a class would look empty.
                disabled={!directory.data}
              />
            </FormControl>
            {classes.isError && (
              <ChoicesNotLoaded message={tClasses('notLoaded')} onRetry={classes.refetch} />
            )}
            {directory.isError && !directory.data && (
              <ChoicesNotLoaded message={tField('studentsNotLoaded')} onRetry={directory.refetch} />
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
                students={pupilsOf(classId).map(({ id, firstName, lastName }) => ({
                  id,
                  name: `${firstName} ${lastName}`,
                }))}
                value={value}
                onChange={onChange}
                emptyHint={tClasses('noStudent')}
              />
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </>
  );
}
