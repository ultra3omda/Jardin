import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, FormField, FormSheet, Picker, colors } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import {
  DISCIPLINE_KEY,
  SEVERITY_OPTIONS,
  createIncident,
  type DisciplineSeverity,
} from '@/lib/api/discipline';
import { isCalendarDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';

const DESCRIPTION_MAX = 5000;
const SANCTION_MAX = 500;

type IncidentTexts = Record<'studentId' | 'type' | 'day' | 'description' | 'sanction', string>;
type IncidentErrors = Partial<IncidentTexts>;

function findErrors({ studentId, day, description }: IncidentTexts): IncidentErrors {
  return {
    studentId: studentId ? undefined : 'Élève requis',
    day: isCalendarDay(day) ? undefined : 'Écrivez la date ainsi : 2026-10-15',
    description: description.trim() ? undefined : 'Description requise',
  };
}

/** Reports an incident, of today unless another day is typed. */
export function IncidentSheet({ onClose }: { onClose: () => void }) {
  const timeZone = useSchoolTimeZone();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<IncidentErrors>({});
  const [texts, setTexts] = useState<IncidentTexts>(() => ({
    studentId: '',
    type: 'MINOR',
    day: isoDateIn(timeZone),
    description: '',
    sanction: '',
  }));
  const change = (field: keyof IncidentTexts) => (text: string) =>
    setTexts((known) => ({ ...known, [field]: text }));

  const saving = useMutation({
    mutationFn: createIncident,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DISCIPLINE_KEY });
      onClose();
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  function save() {
    const found = findErrors(texts);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    send({
      studentId: texts.studentId,
      type: texts.type as DisciplineSeverity,
      occurredAt: texts.day,
      description: texts.description.trim(),
      sanction: texts.sanction.trim() || undefined,
    });
  }

  return (
    <FormSheet
      visible
      title="Signaler un incident"
      onClose={onClose}
      footer={
        <View style={{ gap: 10 }}>
          {saving.error ? (
            <Text
              accessibilityRole="alert"
              style={{ fontSize: 13, color: colors.status.danger500 }}
            >
              L&apos;incident n&apos;est pas enregistré. {saving.error.message}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Button label="Annuler" variant="secondary" onPress={onClose} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Signaler" onPress={save} loading={saving.isPending} />
            </View>
          </View>
        </View>
      }
    >
      <IncidentFields texts={texts} errors={errors} change={change} />
    </FormSheet>
  );
}

interface IncidentFieldsProps {
  texts: IncidentTexts;
  errors: IncidentErrors;
  change: (field: keyof IncidentTexts) => (text: string) => void;
}

function IncidentFields({ texts, errors, change }: IncidentFieldsProps) {
  return (
    <>
      <StudentPicker
        required
        value={texts.studentId}
        onChange={change('studentId')}
        error={errors.studentId}
      />
      <Picker
        label="Gravité"
        value={texts.type}
        onChange={change('type')}
        options={SEVERITY_OPTIONS}
      />
      <FormField
        label="Date"
        required
        value={texts.day}
        onChangeText={change('day')}
        error={errors.day}
        placeholder="AAAA-MM-JJ"
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      <FormField
        label="Description"
        required
        value={texts.description}
        onChangeText={change('description')}
        error={errors.description}
        maxLength={DESCRIPTION_MAX}
        multiline
        placeholder="Ce qui s'est passé…"
      />
      <FormField
        label="Sanction"
        value={texts.sanction}
        onChangeText={change('sanction')}
        maxLength={SANCTION_MAX}
        placeholder="Facultatif"
      />
    </>
  );
}
