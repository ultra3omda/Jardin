import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@klasso/ui-mobile';

interface SheetFooterProps {
  /** What the form does: "Enregistrer", "Signaler"… */
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  /** When "Annuler" would be read as the answer: "Retour". */
  cancelLabel?: string;
  saving: { isPending: boolean; error: Error | null };
  /** It cannot be undone: the button is red. */
  destructive?: boolean;
  /** An answer is missing: there is nothing to send yet. */
  disabled?: boolean;
}

/**
 * The buttons of a form in a sheet. The reason why nothing was saved stands above them:
 * after the last field of a long form, it would be out of sight. Nobody leaves before it is read.
 */
export function SheetFooter({
  submitLabel,
  onSubmit,
  onCancel,
  cancelLabel,
  saving,
  destructive = false,
  disabled = false,
}: SheetFooterProps) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 12 }}>
      {saving.error ? (
        <Text variant="hint" tone="negative" accessibilityRole="alert">
          {t('common.failure', { reason: saving.error.message })}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button
            label={cancelLabel ?? t('common.cancel')}
            variant="secondary"
            onPress={onCancel}
            disabled={saving.isPending}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={submitLabel}
            variant={destructive ? 'danger' : 'primary'}
            onPress={onSubmit}
            loading={saving.isPending}
            disabled={disabled}
          />
        </View>
      </View>
    </View>
  );
}
