import { ICON_SIZE, Icon, Tap } from '@klasso/ui-mobile';

interface DeleteButtonProps {
  /** What it removes, by its name: the same bin stands on every row. */
  label: string;
  disabled?: boolean;
  /** Opens the question: nothing goes before a yes. */
  onPress: () => void;
}

/**
 * The bin at the end of a row. It warns the hand before the question that comes (MASTER.md § 8),
 * and has the room of a finger around it.
 */
export function DeleteButton({ label, disabled, onPress }: DeleteButtonProps) {
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      feedback="warning"
      accessibilityLabel={label}
      style={{ alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name="delete" size={ICON_SIZE.button} tone={disabled ? 'disabled' : 'negative'} />
    </Tap>
  );
}
