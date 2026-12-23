import { useTranslation } from 'react-i18next';

import { Picker } from '@klasso/ui-mobile';

interface YearPickerProps {
  years: readonly string[];
  value: string;
  onChange: (schoolYear: string) => void;
}

/** Chooses the school year whose classes are shown. Left out while there is only one. */
export function YearPicker({ years, value, onChange }: YearPickerProps) {
  const { t } = useTranslation();
  if (years.length < 2) return null;
  return (
    <Picker
      label={t('fields.schoolYear')}
      value={value}
      onChange={onChange}
      options={years.map((year) => ({ value: year, label: year }))}
    />
  );
}
