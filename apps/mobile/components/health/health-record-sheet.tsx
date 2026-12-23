import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { FormField, FormSheet } from '@klasso/ui-mobile';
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
  label: string;
  /** The longest text the API takes. */
  maxLength: number;
  placeholder?: string;
  hint?: string;
  multiline?: boolean;
  keyboardType?: 'phone-pad';
}

const NAME = { maxLength: 160 };
const PHONE = { maxLength: 40, keyboardType: 'phone-pad' } as const;
const TEXT = { maxLength: 2000, multiline: true };
const READ_BY_THE_KITCHEN = {
  ...TEXT,
  hint: 'La cantine le voit avec chaque repas de cet élève.',
};

const FIELDS: TextField[] = [
  { name: 'bloodType', label: 'Groupe sanguin', placeholder: 'O+', maxLength: 8 },
  { name: 'allergies', label: 'Allergies', ...READ_BY_THE_KITCHEN },
  { name: 'dietaryRestrictions', label: 'Régime alimentaire', ...READ_BY_THE_KITCHEN },
  { name: 'chronicConditions', label: 'Affections chroniques', ...TEXT },
  { name: 'medications', label: 'Traitements', ...TEXT },
  { name: 'emergencyContactName', label: "Contact d'urgence", ...NAME },
  { name: 'emergencyContactPhone', label: "Téléphone d'urgence", ...PHONE },
  { name: 'doctorName', label: 'Médecin traitant', ...NAME },
  { name: 'doctorPhone', label: 'Téléphone du médecin', ...PHONE },
  { name: 'notes', label: 'Notes', ...TEXT },
];

const contentOf = (record: HealthRecord | null): HealthRecordContent =>
  Object.fromEntries(FIELDS.map(({ name }) => [name, record?.[name] ?? '']));

/** What is typed in the form, and what saving it does. */
function useHealthRecordForm(record: HealthRecord | null, onSaved: () => void) {
  const queryClient = useQueryClient();
  const [studentId, setStudentId] = useState('');
  const [content, setContent] = useState(() => contentOf(record));
  const [isPupilMissing, setPupilMissing] = useState(false);

  const saving = useMutation({
    mutationFn: () =>
      record
        ? updateHealthRecord(record.id, content)
        : createHealthRecord({ studentId, ...content }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HEALTH_RECORDS_KEY });
      void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
      onSaved();
    },
  });

  function submit() {
    const isMissing = !record && !studentId;
    setPupilMissing(isMissing);
    if (!isMissing) saving.mutate();
  }

  const pupilError = isPupilMissing && !studentId ? 'Élève requis' : undefined;
  return { studentId, setStudentId, pupilError, content, setContent, saving, submit };
}

interface HealthRecordSheetProps {
  /** The record to correct; `null` to write that of a pupil who has none. */
  record: HealthRecord | null;
  onClose: () => void;
}

export function HealthRecordSheet({ record, onClose }: HealthRecordSheetProps) {
  const form = useHealthRecordForm(record, onClose);
  return (
    <FormSheet
      visible
      title={record ? `Dossier santé de ${record.studentName}` : 'Dossier santé'}
      onClose={onClose}
      footer={
        <SheetFooter
          submitLabel="Enregistrer"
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
      {FIELDS.map(({ name, ...field }) => (
        <FormField
          key={name}
          {...field}
          value={form.content[name]}
          onChangeText={(text) => form.setContent((before) => ({ ...before, [name]: text }))}
        />
      ))}
    </FormSheet>
  );
}
