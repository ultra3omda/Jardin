import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FormField, Icon, Tap, semantic } from '@klasso/ui-mobile';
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
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <Step
        label={t('common.previousDay')}
        towards="back"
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
        towards="forward"
        disabled={disabled || isToCome(dayAfter(day))}
        onPress={() => type(dayAfter(day))}
      />
    </View>
  );
}

/** The line of the label above the field and its margin: the arrows stand beside the box. */
const ABOVE_THE_BOX = 28;

interface StepProps {
  label: string;
  /** The arrow follows the way people read: the day before is on the right in Arabic. */
  towards: 'back' | 'forward';
  disabled?: boolean;
  onPress: () => void;
}

function Step({ label, towards, disabled, onPress }: StepProps) {
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      tint="sunken"
      accessibilityLabel={label}
      style={{
        width: TOUCH_TARGET_PX.mobile,
        height: TOUCH_TARGET_PX.mobile,
        marginTop: ABOVE_THE_BOX,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: RADIUS_PX.control,
        borderWidth: 1,
        borderColor: disabled ? semantic.hairline : semantic.control,
        backgroundColor: disabled ? semantic.sunken : semantic.card,
      }}
    >
      <Icon name={towards} tone={disabled ? 'disabled' : 'default'} />
    </Tap>
  );
}
