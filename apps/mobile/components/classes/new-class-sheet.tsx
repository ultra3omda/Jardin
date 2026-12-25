import { schoolYearFrom } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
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
      ...(!name.trim() && { name: t('fields.needed.name') }),
      ...(!level.trim() && { level: t('fields.needed.level') }),
    };
    setErrors(found);
    if (Object.keys(found).length === 0) create.mutate();
  }

  return (
    <FormSheet
      visible
      title={t('classes.new')}
      onClose={onClose}
      isBusy={create.isPending}
      footer={
        <SheetButtons
          label={t('common.create')}
          onSubmit={submit}
          isSubmitting={create.isPending}
          onClose={onClose}
        />
      }
    >
      <FormField
        label={t('fields.name')}
        required
        value={name}
        onChangeText={setName}
        error={errors.name}
        placeholder={t('classes.nameExample')}
      />
      <FormField
        label={t('fields.level')}
        required
        value={level}
        onChangeText={setLevel}
        error={errors.level}
        placeholder={t('classes.levelExample')}
      />
      <Picker
        label={t('fields.schoolYear')}
        required
        value={schoolYear}
        onChange={setSchoolYear}
        options={[
          { value: currentYear, label: t('classes.currentYear', { year: currentYear }) },
          { value: nextYear, label: t('classes.nextYear', { year: nextYear }) },
        ]}
      />
      <Refusal error={create.error} />
    </FormSheet>
  );
}
