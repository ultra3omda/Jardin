import { useTranslation } from 'react-i18next';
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

/**
 * The two buttons at the bottom of a form that opens over a screen. Nobody leaves before the
 * answer: a refusal would not be read.
 */
export function SheetButtons({
  label,
  onSubmit,
  isSubmitting,
  closeLabel,
  onClose,
}: SheetButtonsProps) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Button
          label={closeLabel ?? t('common.cancel')}
          variant="secondary"
          onPress={onClose}
          disabled={isSubmitting}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Button label={label} onPress={onSubmit} loading={isSubmitting} />
      </View>
    </View>
  );
}
