import { View } from 'react-native';

import { Button } from '@klasso/ui-mobile';

interface SheetButtonsProps {
  /** What pressing the main button does. */
  label: string;
  onSubmit: () => void;
  isSubmitting: boolean;
  closeLabel?: string;
  onClose: () => void;
}

/** The two buttons at the bottom of a form that opens over a screen. */
export function SheetButtons({
  label,
  onSubmit,
  isSubmitting,
  closeLabel = 'Annuler',
  onClose,
}: SheetButtonsProps) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Button label={closeLabel} variant="secondary" onPress={onClose} />
      </View>
      <View style={{ flex: 1 }}>
        <Button label={label} onPress={onSubmit} loading={isSubmitting} />
      </View>
    </View>
  );
}
