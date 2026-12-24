import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import { Choice, colors } from '@klasso/ui-mobile';

interface CheckFieldProps {
  label: string;
  /** What ticking it does. */
  hint: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
}

const BOX_SIZE = 22;

/** A box to tick in a form. */
export function CheckField({ label, hint, isChecked, onChange }: CheckFieldProps) {
  return (
    <Choice
      role="checkbox"
      isChosen={isChecked}
      onPress={() => onChange(!isChecked)}
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 44,
        marginBottom: 14,
      }}
    >
      <View
        style={{
          width: BOX_SIZE,
          height: BOX_SIZE,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: isChecked ? colors.action : colors.outline,
          backgroundColor: isChecked ? colors.action : colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {isChecked ? <Ionicons name="checkmark" size={16} color={colors.white} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, color: colors.ink[900] }}>{label}</Text>
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>{hint}</Text>
      </View>
    </Choice>
  );
}
