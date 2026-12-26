import { changedFields } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FormField, Picker, Text } from '@klasso/ui-mobile';
import { FormScreen } from '@/components/ui/form-screen';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { createStudent, updateStudent, type StudentFile } from '@/lib/api/students';
import { useSendOnce } from '@/lib/api/use-send-once';
import { ClassPicker } from './class-picker';
import { ParentPicker } from './parent-picker';
import {
  changesOf,
  errorsOf,
  toNewStudent,
  valuesOf,
  type StudentFormErrors,
  type StudentFormValues,
} from './student-form-values';

const SEXES = ['M', 'F'] as const;
const RELATIONS = ['MOTHER', 'FATHER', 'LEGAL_GUARDIAN', 'OTHER'] as const;

interface StudentFormProps {
  mode: 'create' | 'edit';
  student?: StudentFile;
  onSuccess: (s: StudentFile) => void;
  onCancel: () => void;
}

/** Writes the file of a pupil, new or known. For the direction. */
export function StudentForm({ mode, student, onSuccess, onCancel }: StudentFormProps) {
  const { t } = useTranslation();
  // The file may be read again behind the form: what was typed is told from what it opened with.
  const [opened] = useState<StudentFormValues>(() => valuesOf(student));
  const [form, setForm] = useState(opened);
  const [errors, setErrors] = useState<StudentFormErrors>({});
  const saving = useStudentSaving(student, opened, onSuccess);
  const save = useSendOnce(saving.mutateAsync);

  /** What a field needs to hold one of the values. */
  const field = (key: keyof StudentFormValues) => ({
    value: form[key],
    error: errors[key],
    onChange: (value: string) => {
      setForm((before) => ({ ...before, [key]: value }));
      setErrors((before) => ({ ...before, [key]: undefined }));
    },
  });
  const text = (key: keyof StudentFormValues) => {
    const { onChange, ...rest } = field(key);
    return { ...rest, onChangeText: onChange };
  };

  function submit() {
    const found = errorsOf(form, mode);
    setErrors(found);
    if (Object.keys(found).length === 0) save(form);
  }

  return (
    <FormScreen contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Section title={t('students.sections.identity')}>
        <FormField label={t('fields.firstName')} required {...text('firstName')} />
        <FormField label={t('fields.lastName')} required {...text('lastName')} />
        <DateField label={t('students.birthDate')} required {...text('dateOfBirth')} />
        <Picker
          label={t('students.sex')}
          required
          options={SEXES.map((sex) => ({ value: sex, label: t(`students.sexes.${sex}`) }))}
          placeholder={t('common.choose')}
          {...field('sex')}
        />
      </Section>

      <Section title={t('students.sections.schooling')}>
        <ClassPicker
          presentId={student?.classId}
          canBeEmpty={mode === 'edit'}
          {...field('classId')}
        />
        <DateField label={t('students.enrolmentDate')} {...text('enrollmentDate')} />
      </Section>

      <Section title={t('students.sections.family')}>
        {mode === 'create' ? (
          <>
            <ParentPicker {...field('parentEmail')} />
            <Picker
              label={t('students.relation')}
              options={RELATIONS.map((relation) => ({
                value: relation,
                label: t(`students.relations.${relation}`),
              }))}
              {...field('parentRelationType')}
            />
          </>
        ) : (
          // Read only: saving another address here would not move the access to the pupil.
          <FormField
            label={t('students.parentEmail')}
            value={form.parentEmail}
            editable={false}
            hint={t('students.parentOnWebsite')}
          />
        )}
        <FormField
          label={t('students.siblings')}
          keyboardType="number-pad"
          {...text('siblingsCount')}
          onChangeText={(typed) => field('siblingsCount').onChange(typed.replace(/[^0-9]/g, ''))}
        />
        <FormField label={t('students.address')} {...text('addressLine')} />
        <FormField label={t('students.city')} {...text('city')} />
      </Section>

      <Section title={t('students.sections.health')}>
        <FormField
          label={t('students.medicalNotes')}
          multiline
          hint={t('students.medicalHint')}
          {...text('medicalNotes')}
        />
      </Section>

      <SheetFooter
        submitLabel={mode === 'create' ? t('students.create') : t('common.save')}
        onSubmit={submit}
        onCancel={onCancel}
        saving={saving}
      />
      <LeaveQuestion
        isUnsaved={!saving.isSuccess && changedFields(opened, form).length > 0}
        isSaving={saving.isPending}
      />
    </FormScreen>
  );
}

function useStudentSaving(
  student: StudentFile | undefined,
  opened: StudentFormValues,
  onSuccess: (saved: StudentFile) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (form: StudentFormValues): Promise<StudentFile> => {
      if (!student) return createStudent(toNewStudent(form));
      const changes = changesOf(opened, form);
      return Object.keys(changes).length > 0 ? updateStudent(student.id, changes) : student;
    },
    onSuccess: (saved) => {
      // The number of pupils of the classes follows.
      const changed = [['students'], ['classes'], ...(student ? [['student', student.id]] : [])];
      for (const queryKey of changed) void queryClient.invalidateQueries({ queryKey });
      onSuccess(saved);
    },
  });
}

/** A part of the file: its title is that of a section, the title of the page stands in its bar. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text variant="section" accessibilityRole="header" style={{ marginBottom: 12 }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

interface DateFieldProps {
  label: string;
  required?: boolean;
  value: string;
  error?: string;
  onChangeText: (typed: string) => void;
}

function DateField(props: DateFieldProps) {
  const { t } = useTranslation();
  return (
    <FormField
      {...props}
      placeholder={t('fields.dateFormat')}
      autoCapitalize="none"
      keyboardType="numbers-and-punctuation"
    />
  );
}
