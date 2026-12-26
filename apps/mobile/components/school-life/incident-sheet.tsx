import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, FormSheet, Picker, Text, haptic } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import {
  DISCIPLINE_KEY,
  createIncident,
  severityOptions,
  type DisciplineSeverity,
} from '@/lib/api/discipline';
import { isCalendarDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';

const DESCRIPTION_MAX = 5000;
const SANCTION_MAX = 500;

type IncidentTexts = Record<'studentId' | 'type' | 'day' | 'description' | 'sanction', string>;
type IncidentErrors = Partial<IncidentTexts>;

function findErrors({ studentId, day, description }: IncidentTexts): IncidentErrors {
  return {
    studentId: studentId ? undefined : i18n.t('fields.needed.student'),
    day: isCalendarDay(day) ? undefined : i18n.t('fields.writeDate'),
    description: description.trim() ? undefined : i18n.t('fields.needed.description'),
  };
}

/** Reports an incident, of today unless another day is typed. */
export function IncidentSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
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
      haptic('success');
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
      title={t('discipline.report')}
      onClose={onClose}
      isBusy={saving.isPending}
      footer={
        <View style={{ gap: 12 }}>
          {saving.error ? (
            <Text variant="hint" tone="negative" accessibilityRole="alert">
              {t('discipline.notSaved', { reason: saving.error.message })}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Button
                label={t('common.cancel')}
                variant="secondary"
                onPress={onClose}
                disabled={saving.isPending}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t('discipline.send')} onPress={save} loading={saving.isPending} />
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
  const { t } = useTranslation();
  return (
    <>
      <StudentPicker
        required
        value={texts.studentId}
        onChange={change('studentId')}
        error={errors.studentId}
      />
      <Picker
        label={t('discipline.severityOf')}
        value={texts.type}
        onChange={change('type')}
        options={severityOptions()}
      />
      <FormField
        label={t('fields.date')}
        required
        value={texts.day}
        onChangeText={change('day')}
        error={errors.day}
        placeholder={t('fields.dateFormat')}
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      <FormField
        label={t('fields.description')}
        required
        value={texts.description}
        onChangeText={change('description')}
        error={errors.description}
        maxLength={DESCRIPTION_MAX}
        multiline
        placeholder={t('discipline.whatHappened')}
      />
      <FormField
        label={t('discipline.sanction')}
        value={texts.sanction}
        onChangeText={change('sanction')}
        maxLength={SANCTION_MAX}
        placeholder={t('fields.optional')}
      />
    </>
  );
}
