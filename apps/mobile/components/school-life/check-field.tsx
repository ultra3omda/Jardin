import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';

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
    <Pressable
      onPress={() => onChange(!isChecked)}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      aria-checked={isChecked}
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
          borderColor: isChecked ? colors.ambre[600] : colors.ink[300],
          backgroundColor: isChecked ? colors.ambre[600] : colors.surface,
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
    </Pressable>
  );
}
