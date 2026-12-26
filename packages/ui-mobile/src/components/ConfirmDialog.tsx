// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX } from '@ecole-saas/shared';
import { useContext, useEffect, type ContextType } from 'react';
import { Modal, Platform, View, type ViewStyle } from 'react-native';
import { useUiTexts } from '../texts';
import { semantic } from '../tokens/colors';
import { Button } from './Button';
import { SheetQuestion } from './sheet-question';
import { Text } from './Text';

const VEIL: ViewStyle = {
  flex: 1,
  backgroundColor: semantic.scrim,
  alignItems: 'center',
  justifyContent: 'center',
  padding: 24,
};

const WINDOW: ViewStyle = {
  width: '100%',
  maxWidth: 360,
  backgroundColor: semantic.card,
  borderRadius: RADIUS_PX.floating,
  padding: 20,
};

/** The two answers, side by side; one under the other where a word would be cut in two. */
const ANSWERS: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', gap: 12 };

/** As wide as what it says, then half of the row. */
const ANSWER: ViewStyle = { flexGrow: 1, minWidth: 116 };

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for irreversible actions (delete). */
  destructive?: boolean;
  /** What it sent is on its way: nothing closes it before the answer. */
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Centered confirmation dialog used before any destructive or irreversible
 * mutation (e.g. soft-deleting a student).
 */
export function ConfirmDialog(dialog: ConfirmDialogProps) {
  const ask = useContext(SheetQuestion);
  if (ask && Platform.OS === 'ios') return <AskedInSheet ask={ask} {...dialog} />;
  const { visible, loading, onCancel } = dialog;
  function goBack() {
    if (!loading) onCancel();
  }
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={goBack}>
      <Question {...dialog} />
    </Modal>
  );
}

interface AskedInSheetProps extends ConfirmDialogProps {
  ask: NonNullable<ContextType<typeof SheetQuestion>>;
}

function AskedInSheet({ ask, ...dialog }: AskedInSheetProps) {
  // At each drawing: what it says and what its buttons do may have changed.
  useEffect(() => ask(dialog.visible ? <Question {...dialog} /> : null));
  useEffect(() => () => ask(null), [ask]);
  return null;
}

function Question({
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive,
  loading,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const texts = useUiTexts();
  return (
    <View style={VEIL}>
      <View style={WINDOW}>
        <Text variant="section">{title}</Text>
        <Text tone="muted" style={{ marginTop: 8, marginBottom: 20 }}>
          {message}
        </Text>
        <View style={ANSWERS}>
          <View style={ANSWER}>
            <Button
              label={cancelLabel ?? texts.cancel}
              variant="secondary"
              onPress={onCancel}
              disabled={loading}
            />
          </View>
          <View style={ANSWER}>
            <Button
              label={confirmLabel ?? texts.confirm}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              loading={loading}
            />
          </View>
        </View>
      </View>
    </View>
  );
}
