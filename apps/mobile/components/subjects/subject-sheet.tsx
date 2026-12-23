import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { FormField, FormSheet, parseDecimal } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { createSubject, SUBJECTS_KEY, updateSubject, type Subject } from '@/lib/api/subjects';
import { cleanMark, scoreText } from '@/lib/grades/marks';

const MIN_COEFFICIENT = 1;
const MAX_COEFFICIENT = 10;

interface SubjectSheetProps {
  /** The subject to correct; `null` for a new one. */
  subject: Subject | null;
  onClose: () => void;
}

export function SubjectSheet({ subject, onClose }: SubjectSheetProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(subject?.name ?? '');
  const [emoji, setEmoji] = useState(subject?.emoji ?? '');
  const [coefficient, setCoefficient] = useState(scoreText(subject?.coefficient ?? 1));
  const [isChecked, setChecked] = useState(false);

  const weight = parseDecimal(coefficient);
  const isWeightValid = weight !== null && weight >= MIN_COEFFICIENT && weight <= MAX_COEFFICIENT;
  const nameError = name.trim() ? undefined : 'Donnez un nom à la matière.';
  const weightError = isWeightValid
    ? undefined
    : `Tapez un nombre de ${MIN_COEFFICIENT} à ${MAX_COEFFICIENT}, par exemple 1,5.`;

  const saving = useMutation({
    mutationFn: (input: { name: string; emoji: string; coefficient: number }) =>
      subject ? updateSubject(subject.id, input) : createSubject(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUBJECTS_KEY });
      onClose();
    },
  });

  const submit = () => {
    setChecked(true);
    if (nameError || !isWeightValid) return;
    saving.mutate({ name: name.trim(), emoji: emoji.trim(), coefficient: weight });
  };

  return (
    <FormSheet
      visible
      title={subject ? 'Modifier la matière' : 'Nouvelle matière'}
      onClose={onClose}
      footer={
        <SheetFooter
          submitLabel={subject ? 'Enregistrer' : 'Créer'}
          onSubmit={submit}
          onCancel={onClose}
          saving={saving}
        />
      }
    >
      <FormField
        label="Nom"
        required
        value={name}
        onChangeText={setName}
        error={isChecked ? nameError : undefined}
        placeholder="Mathématiques"
      />
      <FormField label="Emoji" value={emoji} onChangeText={setEmoji} placeholder="🔢" />
      <FormField
        label="Coefficient"
        value={coefficient}
        onChangeText={(text) => setCoefficient(cleanMark(text))}
        keyboardType="decimal-pad"
        error={isChecked ? weightError : undefined}
        hint={`De ${MIN_COEFFICIENT} à ${MAX_COEFFICIENT}`}
      />
    </FormSheet>
  );
}
