import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Card, Icon, Text, semantic, useTheme, type IconName } from '@klasso/ui-mobile';
import type { AppNotification } from '@/lib/api/notifications';
import { clockTimeIn, useSchoolTimeZone } from '@/lib/api/school-day';

/** What each kind of notification is about. The icon says it: no colour per kind. */
const ICONS: Record<string, IconName> = {
  MESSAGE: 'message',
  GRADE: 'book',
  ATTENDANCE: 'users',
  INVOICE: 'card',
  PAYMENT_REMINDER: 'cash',
  ANNOUNCEMENT: 'megaphone',
  OBSERVATION: 'eye',
  ACTIVITY_REPORT: 'palette',
  APPOINTMENT: 'calendar',
  SYSTEM: 'bell',
};

/** A kind added to the database after this version of the app is still a notification. */
const iconOf = (type: string): IconName => ICONS[type] ?? ICONS.SYSTEM;

const MEDALLION = 40;
const DOT = 10;

const ROW: ViewStyle = { flexDirection: 'row', alignItems: 'flex-start', gap: 12 };

const MEDALLION_SHAPE: ViewStyle = {
  width: MEDALLION,
  height: MEDALLION,
  borderRadius: RADIUS_PX.pill,
  backgroundColor: semantic.sunken,
  alignItems: 'center',
  justifyContent: 'center',
};

interface NotificationRowProps {
  notification: AppNotification;
  /** Left out when there is nothing to open nor to mark as read. */
  onPress?: () => void;
}

/** One notification: what it is about, its sentence, the hour it came, and whether it was read. */
export function NotificationRow({ notification, onPress }: NotificationRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { type, title, body, readAt, createdAt } = notification;
  const isUnread = !readAt;
  // The day is written above the rows of that day: a row says the hour, on the clock of the school.
  const when = clockTimeIn(useSchoolTimeZone(), new Date(createdAt));
  const read = `${title}. ${body} ${when}`;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={isUnread ? `${t('notifications.isUnread')} ${read}` : read}
      style={ROW}
    >
      <View style={MEDALLION_SHAPE}>
        <Icon name={iconOf(type)} tone="muted" />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant={isUnread ? 'cardTitle' : 'body'}>{title}</Text>
        <Text variant="hint" tone={isUnread ? 'default' : 'muted'}>
          {body}
        </Text>
        <Text variant="hint" tone="muted">
          {when}
        </Text>
      </View>
      {/* Not read yet: a dot in the colour of the school. Nothing went wrong, so it is never red. */}
      {isUnread ? (
        <View
          style={{
            width: DOT,
            height: DOT,
            marginTop: 8,
            borderRadius: RADIUS_PX.pill,
            backgroundColor: theme.primary,
          }}
        />
      ) : null}
    </Card>
  );
}
