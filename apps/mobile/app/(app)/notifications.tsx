import { isoDateIn } from '@ecole-saas/shared';
import type { Href } from 'expo-router';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, EmptyState, ErrorState, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { NotificationRow } from '@/components/notifications/notification-row';
import { Coming } from '@/components/ui/coming';
import { Notice } from '@/components/ui/notice';
import { SectionHeading } from '@/components/ui/section-heading';
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  type AppNotification,
} from '@/lib/api/notifications';
import { dayAfter, formatDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { asTitle } from '@/lib/i18n/punctuation';
import { SPOTS } from '@/lib/illustrations';
import { knownScreen, useOpenNotification } from '@/lib/notifications/routes';
import { useRefreshControl } from '@/lib/use-refresh-control';

const PLACEHOLDERS = [0, 1, 2, 3, 4];
/** A title, a sentence of two lines and the time. */
const ROW_HEIGHT = 104;

interface Day {
  day: string;
  notifications: AppNotification[];
}

/** The notifications of each day at the school, in the order they came in: the latest first. */
function byDay(notifications: AppNotification[], timeZone: string): Day[] {
  return notifications.reduce<Day[]>((days, notification) => {
    const day = isoDateIn(timeZone, new Date(notification.createdAt));
    const last = days.at(-1);
    if (last?.day !== day) return [...days, { day, notifications: [notification] }];
    return [...days.slice(0, -1), { day, notifications: [...last.notifications, notification] }];
  }, []);
}

function dayTitle(day: string, today: string, t: TFunction): string {
  if (day === today) return t('common.today');
  if (day === dayAfter(today, -1)) return t('common.yesterday');
  return asTitle(formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' }));
}

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const inbox = useNotifications();
  const { data: notifications, refetch } = inbox;
  const refreshControl = useRefreshControl(refetch);
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      <SectionHeading section="notifications" title={t('notifications.title')} />
      {notifications?.some((n) => !n.readAt) ? (
        <View style={{ alignSelf: 'flex-end', marginBottom: 8 }}>
          <Button
            label={t('notifications.markAllRead')}
            variant="ghost"
            onPress={() => markAllRead.mutate()}
          />
        </View>
      ) : null}
      <Refused error={markAllRead.error ?? markRead.error} />

      {!notifications && inbox.isError ? (
        <ErrorState message={t('notifications.notLoaded')} onRetry={() => void refetch()} />
      ) : !notifications ? (
        <Coming label={t('notifications.loading')}>
          {PLACEHOLDERS.map((placeholder) => (
            <Skeleton key={placeholder} height={ROW_HEIGHT} shape="block" />
          ))}
        </Coming>
      ) : notifications.length === 0 ? (
        <EmptyState
          picture={SPOTS['tout-est-lu']}
          title={t('notifications.none')}
          description={t('notifications.noneText')}
        />
      ) : (
        <Inbox
          notifications={notifications}
          onRead={(n) => {
            if (!n.readAt) markRead.mutate(n.id);
          }}
        />
      )}

      {notifications?.length ? <OlderOnes inbox={inbox} /> : null}
    </ScrollView>
  );
}

/** Why nothing was marked as read, in the words of the server. */
function Refused({ error }: { error: Error | null }) {
  if (!error) return null;
  return (
    <Text variant="hint" tone="negative" accessibilityRole="alert" style={{ marginBottom: 8 }}>
      {error.message}
    </Text>
  );
}

/** The way to what came before, and the reason why it did not come. */
function OlderOnes({ inbox }: { inbox: ReturnType<typeof useNotifications> }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      {inbox.isFetchNextPageError ? (
        <Notice tone="error" text={t('notifications.olderNotLoaded')} />
      ) : null}
      {inbox.hasNextPage ? (
        <Button
          label={t('notifications.older')}
          variant="ghost"
          onPress={() => void inbox.fetchNextPage()}
          loading={inbox.isFetchingNextPage}
        />
      ) : null}
    </View>
  );
}

interface InboxProps {
  notifications: AppNotification[];
  /** Marks it as read, if it was not. */
  onRead: (notification: AppNotification) => void;
}

/** One list, with the day above the first notification of each day. */
function Inbox({ notifications, onRead }: InboxProps) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const today = isoDateIn(timeZone);
  const openNotification = useOpenNotification();

  function open(notification: AppNotification, route: Href | null) {
    onRead(notification);
    if (route) openNotification(route);
  }

  return (
    <View style={{ gap: 24 }}>
      {byDay(notifications, timeZone).map(({ day, notifications: ofDay }) => (
        <View key={day} style={{ gap: 8 }}>
          <Text variant="hintStrong" tone="muted" accessibilityRole="header">
            {dayTitle(day, today, t)}
          </Text>
          {ofDay.map((notification) => {
            const route = knownScreen(notification.destination?.mobile);
            const canPress = !!route || !notification.readAt;
            return (
              <NotificationRow
                key={notification.id}
                notification={notification}
                onPress={canPress ? () => open(notification, route) : undefined}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}
