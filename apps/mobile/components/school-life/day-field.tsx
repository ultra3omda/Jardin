import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { FormField, colors, radius } from '@klasso/ui-mobile';
import { Chevron } from '@/components/ui/chevron';
import { refusalText } from '@/lib/api/refusal-text';
import { dayAfter, formatDay, isCalendarDay } from '@/lib/api/school-day';

interface DayFieldProps {
  day: string;
  /** Called with a whole day only: what is half typed stays in the field. */
  onDay: (day: string) => void;
  /** Today, for what cannot be written before the day itself. */
  latest?: string;
  disabled?: boolean;
}

/** The day a screen is about: one step back or forward, or typed. */
export function DayField({ day, onDay, latest, disabled }: DayFieldProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState<string | null>(null);
  const isToCome = (text: string) => latest !== undefined && isCalendarDay(text) && text > latest;

  function type(text: string) {
    if (!isCalendarDay(text) || isToCome(text)) {
      setTyped(text);
      return;
    }
    setTyped(null);
    if (text !== day) onDay(text);
  }

  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Step
        label={t('common.previousDay')}
        towards="previous"
        disabled={disabled}
        onPress={() => type(dayAfter(day, -1))}
      />
      <View style={{ flex: 1 }}>
        <FormField
          label={t('fields.date')}
          value={typed ?? day}
          onChangeText={type}
          onBlur={() => setTyped(null)}
          editable={!disabled}
          hint={typed === null ? undefined : t('common.stillShowing', { day: formatDay(day) })}
          error={typed && isToCome(typed) ? refusalText(400, 'DAY_TO_COME', {}) : undefined}
          placeholder={t('fields.dateFormat')}
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      </View>
      <Step
        label={t('common.nextDay')}
        towards="next"
        disabled={disabled || isToCome(dayAfter(day))}
        onPress={() => type(dayAfter(day))}
      />
    </View>
  );
}

/** Height of the label above the field, so that the arrows stand beside its box. */
const LABEL_HEIGHT = 24;

function Step({
  label,
  towards,
  disabled,
  onPress,
}: {
  label: string;
  towards: ComponentProps<typeof Chevron>['towards'];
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
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Chevron towards={towards} color={colors.ink[700]} />
    </Pressable>
  );
}
