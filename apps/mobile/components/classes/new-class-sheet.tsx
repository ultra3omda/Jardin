import { schoolYearFrom } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { FormField, FormSheet, Picker } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { SheetButtons } from '@/components/ui/sheet-buttons';
import { CLASSES_KEYS, createClass, type ClassSummary } from '@/lib/api/classes';
import { useCurrentSchoolYear } from '@/lib/school/class-years';

interface NewClassSheetProps {
  onClose: () => void;
  onCreated: (created: ClassSummary) => void;
}

/** Creates a class, in the school year in progress unless the next one is chosen. */
export function NewClassSheet({ onClose, onCreated }: NewClassSheetProps) {
  const qc = useQueryClient();
  const currentYear = useCurrentSchoolYear();
  const nextYear = schoolYearFrom(currentYear, 1);
  const [name, setName] = useState('');
  const [level, setLevel] = useState('');
  const [schoolYear, setSchoolYear] = useState(currentYear);
  const [errors, setErrors] = useState<{ name?: string; level?: string }>({});

  const create = useMutation({
    mutationFn: () => createClass({ name: name.trim(), level: level.trim(), schoolYear }),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: CLASSES_KEYS.all });
      onCreated(created);
    },
  });

  function submit() {
    const found = {
      ...(!name.trim() && { name: 'Nom requis' }),
      ...(!level.trim() && { level: 'Niveau requis' }),
    };
    setErrors(found);
    if (Object.keys(found).length === 0) create.mutate();
  }

  return (
    <FormSheet
      visible
      title="Nouvelle classe"
      onClose={onClose}
      footer={
        <SheetButtons
          label="Créer"
          onSubmit={submit}
          isSubmitting={create.isPending}
          onClose={onClose}
        />
      }
    >
      <FormField
        label="Nom"
        required
        value={name}
        onChangeText={setName}
        error={errors.name}
        placeholder="CP-A"
      />
      <FormField
        label="Niveau"
        required
        value={level}
        onChangeText={setLevel}
        error={errors.level}
        placeholder="CP"
      />
      <Picker
        label="Année scolaire"
        required
        value={schoolYear}
        onChange={setSchoolYear}
        options={[
          { value: currentYear, label: `${currentYear} (en cours)` },
          { value: nextYear, label: `${nextYear} (à venir)` },
        ]}
      />
      <Refusal error={create.error} />
    </FormSheet>
  );
}
