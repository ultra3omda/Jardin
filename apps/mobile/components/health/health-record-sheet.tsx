import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { changedFields, onlyChanged, whose } from '@ecole-saas/shared';
import { FormField, FormSheet, haptic } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { MEALS_KEY } from '@/lib/api/canteen';
import {
  HEALTH_RECORDS_KEY,
  createHealthRecord,
  updateHealthRecord,
  type HealthRecord,
  type HealthRecordContent,
} from '@/lib/api/health';

interface TextField {
  name: keyof HealthRecordContent;
  /** The longest text the API takes. */
  maxLength: number;
  placeholder?: string;
  isReadByKitchen?: boolean;
  multiline?: boolean;
  keyboardType?: 'phone-pad';
}

const NAME = { maxLength: 160 };
const PHONE = { maxLength: 40, keyboardType: 'phone-pad' } as const;
const TEXT = { maxLength: 2000, multiline: true };
const READ_BY_THE_KITCHEN = { ...TEXT, isReadByKitchen: true };

const FIELDS: TextField[] = [
  { name: 'bloodType', placeholder: 'O+', maxLength: 8 },
  { name: 'allergies', ...READ_BY_THE_KITCHEN },
  { name: 'dietaryRestrictions', ...READ_BY_THE_KITCHEN },
  { name: 'chronicConditions', ...TEXT },
  { name: 'medications', ...TEXT },
  { name: 'emergencyContactName', ...NAME },
  { name: 'emergencyContactPhone', ...PHONE },
  { name: 'doctorName', ...NAME },
  { name: 'doctorPhone', ...PHONE },
  { name: 'notes', ...TEXT },
];

const contentOf = (record: HealthRecord | null): HealthRecordContent =>
  Object.fromEntries(FIELDS.map(({ name }) => [name, record?.[name] ?? '']));

/** What is typed in the form, and what saving it does. */
function useHealthRecordForm(record: HealthRecord | null, onSaved: () => void) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [studentId, setStudentId] = useState('');
  const [opened] = useState(() => contentOf(record));
  const [content, setContent] = useState(opened);
  const [isPupilMissing, setPupilMissing] = useState(false);

  const saving = useMutation({
    mutationFn: () =>
      record
        ? updateHealthRecord(record.id, onlyChanged(content, changedFields(opened, content)))
        : createHealthRecord({ studentId, ...content }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HEALTH_RECORDS_KEY });
      void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
      haptic('success');
      onSaved();
    },
  });

  function submit() {
    const isMissing = !record && !studentId;
    setPupilMissing(isMissing);
    if (!isMissing) saving.mutate();
  }

  const pupilError = isPupilMissing && !studentId ? t('fields.needed.student') : undefined;
  return { studentId, setStudentId, pupilError, content, setContent, saving, submit };
}

interface HealthRecordSheetProps {
  /** The record to correct; `null` to write that of a pupil who has none. */
  record: HealthRecord | null;
  onClose: () => void;
}

export function HealthRecordSheet({ record, onClose }: HealthRecordSheetProps) {
  const { t } = useTranslation();
  const form = useHealthRecordForm(record, onClose);
  return (
    <FormSheet
      visible
      title={record ? t('health.recordOf', whose(record.studentName)) : t('health.new')}
      onClose={onClose}
      isBusy={form.saving.isPending}
      footer={
        <SheetFooter
          submitLabel={t('common.save')}
          onSubmit={form.submit}
          onCancel={onClose}
          saving={form.saving}
        />
      }
    >
      {record ? null : (
        <StudentPicker
          required
          value={form.studentId}
          onChange={form.setStudentId}
          error={form.pupilError}
        />
      )}
      {FIELDS.map(({ name, isReadByKitchen, ...field }) => (
        <FormField
          key={name}
          {...field}
          label={t(`health.fields.${name}`)}
          hint={isReadByKitchen ? t('health.readByKitchen') : undefined}
          value={form.content[name]}
          onChangeText={(text) => form.setContent((before) => ({ ...before, [name]: text }))}
        />
      ))}
    </FormSheet>
  );
}
