import { RADIUS_PX } from '@ecole-saas/shared';
import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { Choice, Icon, haptic, semantic, useTheme } from '@klasso/ui-mobile';

/** Side of the box that is ticked; the row around it is what a finger presses. */
const BOX = 24;
const TICK = 16;

interface TickBoxProps {
  /** All that is written beside the box: a screen reader says it at once. */
  name: string;
  isTicked: boolean;
  onToggle: () => void;
  style?: ViewStyle;
  children: ReactNode;
}

/** A row to tick: the box, then what it stands for. */
export function TickBox({ name, isTicked, onToggle, style, children }: TickBoxProps) {
  const theme = useTheme();
  return (
    <Choice
      role="checkbox"
      isChosen={isTicked}
      onPress={() => {
        haptic('selection');
        onToggle();
      }}
      accessibilityLabel={name}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}
    >
      <View
        style={{
          width: BOX,
          height: BOX,
          borderRadius: RADIUS_PX.mark,
          borderWidth: 2,
          // Seen on white even when the colour of the school is a pale one.
          borderColor: isTicked ? theme.primaryText : semantic.control,
          backgroundColor: isTicked ? theme.primary : semantic.card,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {isTicked ? <Icon name="check" size={TICK} color={theme.onPrimary} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </Choice>
  );
}
