import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@klasso/ui-mobile';
import { NewAccountSheet } from '@/components/accounts/new-account-sheet';
import { useDirectory } from '@/lib/api/staff';
import { emailText } from '@/lib/email-text';
import { RemotePicker } from './remote-picker';

interface ParentPickerProps {
  /** Email of the chosen parent account: what the API links a new pupil with. */
  value: string;
  onChange: (email: string) => void;
  error?: string;
}

/** Chooses the parent account of a new pupil, or creates it on the spot. */
export function ParentPicker({ value, onChange, error }: ParentPickerProps) {
  const { t } = useTranslation();
  const parents = useDirectory('parents');
  const [isAdding, setIsAdding] = useState(false);
  const options = useMemo(
    () =>
      (parents.data?.items ?? []).map((parent) => ({
        value: parent.email,
        label: `${parent.firstName} ${parent.lastName}`,
        hint: emailText(parent.email, t),
      })),
    [parents.data, t],
  );

  return (
    <>
      <RemotePicker
        label={t('fields.parent')}
        required
        value={value}
        onChange={onChange}
        error={error}
        source={parents}
        options={options}
        placeholder={t('fields.chooseParent')}
        emptyPlaceholder={t('fields.noParent')}
        emptyText={t('fields.noParentFound')}
        loadError={t('fields.parentsNotLoaded')}
      />
      <View style={{ marginTop: -6, marginBottom: 14 }}>
        <Button
          label={t('students.newParent')}
          variant="secondary"
          onPress={() => setIsAdding(true)}
        />
      </View>
      {isAdding ? (
        <NewAccountSheet
          kind="parents"
          onClose={() => setIsAdding(false)}
          onCreated={({ email }) => onChange(email)}
        />
      ) : null}
    </>
  );
}
