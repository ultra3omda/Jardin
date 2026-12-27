import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet, Picker, haptic } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import {
  SAFETY_DRILLS_KEY,
  createSafetyDrill,
  drillTypes,
  type DrillType,
} from '@/lib/api/security';
import { MomentFields, instantOf, momentErrors, nowIn } from './moment-fields';

/** The longest drill the API takes: a whole day. */
const LONGEST_MIN = 24 * 60;
const MAX_NOTES_LENGTH = 5000;

/** Records a safety drill. Shown while the form is open: it starts on that moment. */
export function DrillSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const timeZone = useSchoolTimeZone();
  const [type, setType] = useState<DrillType>('FIRE');
  const [when, setWhen] = useState(() => nowIn(timeZone));
  const [durationMin, setDurationMin] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const creation = useMutation({
    mutationFn: () =>
      createSafetyDrill({
        type,
        conductedAt: instantOf(when, timeZone),
        durationMin: durationMin ? Number(durationMin) : undefined,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SAFETY_DRILLS_KEY });
      haptic('success');
      onClose();
    },
  });

  function submit() {
    const isLengthWrong =
      durationMin && (Number(durationMin) < 1 || Number(durationMin) > LONGEST_MIN);
    const found = {
      ...momentErrors(when),
      ...(isLengthWrong ? { durationMin: t('fields.durationLimits', { max: LONGEST_MIN }) } : {}),
    };
    setErrors(found);
    if (Object.keys(found).length === 0) creation.mutate();
  }

  return (
    <FormSheet
      visible
      title={t('security.newDrill')}
      onClose={onClose}
      isBusy={creation.isPending}
      footer={
        <SheetFooter
          submitLabel={t('common.save')}
          onSubmit={submit}
          onCancel={onClose}
          saving={creation}
        />
      }
    >
      <Picker
        label={t('fields.type')}
        required
        value={type}
        onChange={(value) => setType(value as DrillType)}
        options={drillTypes()}
      />
      <MomentFields value={when} onChange={setWhen} errors={errors} />
      <FormField
        label={t('fields.duration')}
        value={durationMin}
        onChangeText={(text) => setDurationMin(text.replace(/[^0-9]/g, ''))}
        error={errors.durationMin}
        keyboardType="number-pad"
        placeholder={t('fields.optional')}
      />
      <FormField
        label={t('fields.notes')}
        value={notes}
        onChangeText={setNotes}
        maxLength={MAX_NOTES_LENGTH}
        placeholder={t('fields.optional')}
      />
    </FormSheet>
  );
}
