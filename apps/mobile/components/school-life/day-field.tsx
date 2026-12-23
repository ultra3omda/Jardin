import { Ionicons } from '@expo/vector-icons';
import { useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { FormField, colors, radius } from '@klasso/ui-mobile';
import { dayAfter, formatDay, isCalendarDay } from '@/lib/api/school-day';

interface DayFieldProps {
  day: string;
  /** Called with a whole day only: what is half typed stays in the field. */
  onDay: (day: string) => void;
  disabled?: boolean;
}

/** The day a screen is about: one step back or forward, or typed. */
export function DayField({ day, onDay, disabled }: DayFieldProps) {
  const [typed, setTyped] = useState<string | null>(null);

  function type(text: string) {
    if (!isCalendarDay(text)) {
      setTyped(text);
      return;
    }
    setTyped(null);
    if (text !== day) onDay(text);
  }

  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Step
        label="Jour précédent"
        icon="chevron-back"
        disabled={disabled}
        onPress={() => type(dayAfter(day, -1))}
      />
      <View style={{ flex: 1 }}>
        <FormField
          label="Date"
          value={typed ?? day}
          onChangeText={type}
          onBlur={() => setTyped(null)}
          editable={!disabled}
          hint={typed === null ? undefined : `Vous voyez encore le ${formatDay(day)}.`}
          placeholder="AAAA-MM-JJ"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      </View>
      <Step
        label="Jour suivant"
        icon="chevron-forward"
        disabled={disabled}
        onPress={() => type(dayAfter(day))}
      />
    </View>
  );
}

/** Height of the label above the field, so that the arrows stand beside its box. */
const LABEL_HEIGHT = 24;

function Step({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: 44,
        height: 46,
        marginTop: LABEL_HEIGHT,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <Ionicons name={icon} size={20} color={colors.ink[700]} />
    </Pressable>
  );
}
