import { isoDateIn } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text, statusColors } from '@klasso/ui-mobile';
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
        backgroundColor: statusColors.caution.bg,
      }}
    >
      <Text variant="hint" tone="caution" accessibilityRole="alert" style={{ flex: 1 }}>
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
