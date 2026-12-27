import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet, haptic, parseDecimal, useToast } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { createSubject, SUBJECTS_KEY, updateSubject, type Subject } from '@/lib/api/subjects';
import { useSendOnce } from '@/lib/api/use-send-once';
import { cleanMark, scoreText } from '@/lib/grades/marks';

const MIN_COEFFICIENT = 1;
const MAX_COEFFICIENT = 10;
const EXAMPLE = 1.5;

interface SubjectSheetProps {
  /** The subject to correct; `null` for a new one. */
  subject: Subject | null;
  onClose: () => void;
}

export function SubjectSheet({ subject, onClose }: SubjectSheetProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState(subject?.name ?? '');
  const [emoji, setEmoji] = useState(subject?.emoji ?? '');
  const [coefficient, setCoefficient] = useState(scoreText(subject?.coefficient ?? 1));
  const [isChecked, setChecked] = useState(false);

  const weight = parseDecimal(coefficient);
  const isWeightValid = weight !== null && weight >= MIN_COEFFICIENT && weight <= MAX_COEFFICIENT;
  const range = { min: MIN_COEFFICIENT, max: MAX_COEFFICIENT };
  const nameError = name.trim() ? undefined : t('subjects.nameNeeded');
  const weightError = isWeightValid
    ? undefined
    : t('subjects.writeNumber', { ...range, example: scoreText(EXAMPLE) });

  const saving = useMutation({
    mutationFn: (input: { name: string; emoji: string; coefficient: number }) =>
      subject ? updateSubject(subject.id, input) : createSubject(input),
    onSuccess: () => {
      haptic('success');
      toast.show({ message: t('subjects.saved'), role: 'positive' });
      void queryClient.invalidateQueries({ queryKey: SUBJECTS_KEY });
      onClose();
    },
  });
  const save = useSendOnce(saving.mutateAsync);

  const submit = () => {
    setChecked(true);
    if (nameError || !isWeightValid) return;
    save({ name: name.trim(), emoji: emoji.trim(), coefficient: weight });
  };

  return (
    <FormSheet
      visible
      title={subject ? t('subjects.edit') : t('subjects.new')}
      onClose={onClose}
      isBusy={saving.isPending}
      footer={
        <SheetFooter
          submitLabel={subject ? t('common.save') : t('common.create')}
          onSubmit={submit}
          onCancel={onClose}
          saving={saving}
        />
      }
    >
      <FormField
        label={t('fields.name')}
        required
        value={name}
        onChangeText={setName}
        error={isChecked ? nameError : undefined}
        placeholder={t('subjects.nameExample')}
      />
      <FormField
        label={t('subjects.emoji')}
        value={emoji}
        onChangeText={setEmoji}
        placeholder="🔢"
      />
      <FormField
        label={t('subjects.coefficient')}
        value={coefficient}
        onChangeText={(text) => setCoefficient(cleanMark(text))}
        keyboardType="decimal-pad"
        error={isChecked ? weightError : undefined}
        hint={t('subjects.range', range)}
      />
    </FormSheet>
  );
}
