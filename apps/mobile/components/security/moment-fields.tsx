import { View } from 'react-native';

import { formatDateTimeIn, isoDateIn } from '@ecole-saas/shared';
import { FormField } from '@klasso/ui-mobile';
import { isCalendarDay, useSchoolTimeZone } from '@/lib/api/school-day';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** When something happened, as the clock on the wall of the school showed it. */
export interface Moment {
  /** `YYYY-MM-DD`. */
  day: string;
  /** `HH:MM`. */
  time: string;
}

export function nowIn(timeZone: string): Moment {
  const now = new Date();
  return {
    day: isoDateIn(timeZone, now),
    time: formatDateTimeIn(timeZone, now, 'fr', { hour: '2-digit', minute: '2-digit' }),
  };
}

/** What is wrong with it, by field; empty when it can be sent. */
export function momentErrors({ day, time }: Moment): Record<string, string> {
  return {
    ...(isCalendarDay(day) ? {} : { day: 'Format AAAA-MM-JJ' }),
    ...(TIME_RE.test(time) ? {} : { time: 'Format HH:MM' }),
  };
}

/** How the registers show a moment of the API: "15/10/2026 14:00", on the clock of the school. */
export function useShownMoment(): (instant: string) => string {
  const timeZone = useSchoolTimeZone();
  return (instant) => formatDateTimeIn(timeZone, new Date(instant), 'fr');
}

interface MomentFieldsProps {
  value: Moment;
  onChange: (moment: Moment) => void;
  errors: Record<string, string>;
}

export function MomentFields({ value, onChange, errors }: MomentFieldsProps) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 3 }}>
        <FormField
          label="Date"
          required
          value={value.day}
          onChangeText={(day) => onChange({ ...value, day })}
          error={errors.day}
          placeholder="AAAA-MM-JJ"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      </View>
      <View style={{ flex: 2 }}>
        <FormField
          label="Heure"
          required
          value={value.time}
          onChangeText={(time) => onChange({ ...value, time })}
          error={errors.time}
          placeholder="HH:MM"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      </View>
    </View>
  );
}
