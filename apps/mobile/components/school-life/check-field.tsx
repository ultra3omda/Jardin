import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { View } from 'react-native';

import { Choice, Icon, Text, haptic, semantic, useTheme } from '@klasso/ui-mobile';

interface CheckFieldProps {
  label: string;
  /** What ticking it does. */
  hint: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
}

const BOX_SIZE = 24;
const TICK_SIZE = 16;

/** A box to tick in a form. */
export function CheckField({ label, hint, isChecked, onChange }: CheckFieldProps) {
  const theme = useTheme();
  function tick() {
    haptic('selection');
    onChange(!isChecked);
  }
  return (
    <Choice
      role="checkbox"
      isChosen={isChecked}
      onPress={tick}
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: TOUCH_TARGET_PX.mobile,
        marginBottom: 16,
      }}
    >
      <View
        style={{
          width: BOX_SIZE,
          height: BOX_SIZE,
          borderRadius: RADIUS_PX.mark,
          borderWidth: 2,
          borderColor: isChecked ? theme.primary : semantic.control,
          backgroundColor: isChecked ? theme.primary : semantic.card,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {isChecked ? <Icon name="check" size={TICK_SIZE} color={theme.onPrimary} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text>{label}</Text>
        <Text variant="hint" tone="muted">
          {hint}
        </Text>
      </View>
    </Choice>
  );
}
