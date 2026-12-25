import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatDateTimeIn, isoDateIn, localDateTimeToIso } from '@ecole-saas/shared';
import { FormField } from '@klasso/ui-mobile';
import { clockTimeIn, isCalendarDay, readClockTime, useSchoolTimeZone } from '@/lib/api/school-day';
import i18n, { currentLanguage } from '@/lib/i18n';

/** When something happened, as typed: what the clock on the wall of the school showed. */
export interface Moment {
  /** `YYYY-MM-DD`. */
  day: string;
  /** "14:30", "9h05"… */
  time: string;
}

export function nowIn(timeZone: string): Moment {
  const now = new Date();
  return { day: isoDateIn(timeZone, now), time: clockTimeIn(timeZone, now) };
}

/** What is wrong with it, by field; empty when it can be sent. */
export function momentErrors({ day, time }: Moment): Record<string, string> {
  return {
    ...(isCalendarDay(day) ? {} : { day: i18n.t('fields.writeDate') }),
    ...(readClockTime(time) ? {} : { time: i18n.t('fields.writeTime') }),
  };
}

/** The same moment for the API. For a moment without errors only. */
export function instantOf({ day, time }: Moment, timeZone: string): string {
  return localDateTimeToIso(`${day}T${readClockTime(time) ?? time}`, timeZone);
}

/** How the registers show a moment of the API: "15/10/2026 14:00", on the clock of the school. */
export function useShownMoment(): (instant: string) => string {
  const timeZone = useSchoolTimeZone();
  return (instant) => formatDateTimeIn(timeZone, new Date(instant), currentLanguage());
}

interface MomentFieldsProps {
  value: Moment;
  onChange: (moment: Moment) => void;
  errors: Record<string, string>;
}

export function MomentFields({ value, onChange, errors }: MomentFieldsProps) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 3 }}>
        <FormField
          label={t('fields.date')}
          required
          value={value.day}
          onChangeText={(day) => onChange({ ...value, day })}
          error={errors.day}
          placeholder={t('fields.dateFormat')}
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      </View>
      <View style={{ flex: 2 }}>
        <FormField
          label={t('fields.time')}
          required
          value={value.time}
          onChangeText={(time) => onChange({ ...value, time })}
          error={errors.time}
          placeholder="14:30"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      </View>
    </View>
  );
}
