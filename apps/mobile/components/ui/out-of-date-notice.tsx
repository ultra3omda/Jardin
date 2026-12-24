import { isoDateIn } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, colors, fonts } from '@klasso/ui-mobile';
import { clockTimeIn, formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';
import { useOutOfDate } from '@/lib/api/use-out-of-date';

/** Since when the app has not been read again: without it, old figures pass for those of now. */
export function OutOfDateNotice() {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const { since, isReading, readAgain } = useOutOfDate();
  if (since === null) return null;

  const readAt = new Date(since);
  const isToday = isoDateIn(timeZone, readAt) === isoDateIn(timeZone);
  const sentence = isToday
    ? t('common.outOfDateTime', { time: clockTimeIn(timeZone, readAt) })
    : t('common.outOfDateMoment', { moment: formatMoment(readAt.toISOString(), timeZone) });

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        paddingHorizontal: 16,
        backgroundColor: colors.gold[50],
      }}
    >
      <Text
        accessibilityRole="alert"
        style={{ flex: 1, fontSize: 13, fontFamily: fonts.body, color: colors.ink[700] }}
      >
        {sentence}
      </Text>
      <Button
        label={t('common.retry')}
        variant="secondary"
        disabled={isReading}
        onPress={readAgain}
      />
    </View>
  );
}
