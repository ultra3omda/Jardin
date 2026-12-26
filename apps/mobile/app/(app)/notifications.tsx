import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Href } from 'expo-router';

import { Button, EmptyState, ErrorState, colors, radius, useTheme } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { Refusal } from '@/components/ui/refusal';
import {
  useNotifications,
  useMarkRead,
  useMarkAllRead,
  type AppNotification,
} from '@/lib/api/notifications';
import { knownScreen, useOpenNotification } from '@/lib/notifications/routes';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { SPOTS } from '@/lib/illustrations';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TYPE_COLORS: Record<string, string> = {
  MESSAGE: '#60a5fa',
  GRADE: '#34d399',
  ATTENDANCE: '#f2683f',
  INVOICE: '#f87171',
  ANNOUNCEMENT: '#a78bfa',
  SYSTEM: '#94a3b8',
};

function typeColor(type: string): string {
  return TYPE_COLORS[type] ?? TYPE_COLORS.SYSTEM;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function relativeTime(iso: string, t: TFunction): string {
  const elapsed = Date.now() - Date.parse(iso);
  if (elapsed < MINUTE_MS) return t('common.ago.now');
  if (elapsed < HOUR_MS) return t('common.ago.minutes', { count: Math.floor(elapsed / MINUTE_MS) });
  if (elapsed < DAY_MS) return t('common.ago.hours', { count: Math.floor(elapsed / HOUR_MS) });
  return t('common.ago.days', { count: Math.floor(elapsed / DAY_MS) });
}

// ---------------------------------------------------------------------------
// Skeleton row
// ---------------------------------------------------------------------------

function NotifSkeleton() {
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <View
        style={{
          marginTop: 4,
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: colors.paper[100],
          flexShrink: 0,
        }}
      />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ height: 13, width: '70%', backgroundColor: colors.paper[100], borderRadius: 4 }} />
        <View style={{ height: 11, width: '90%', backgroundColor: colors.paper[100], borderRadius: 4 }} />
        <View style={{ height: 10, width: '30%', backgroundColor: colors.paper[100], borderRadius: 4 }} />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Notification row
// ---------------------------------------------------------------------------

interface NotifRowProps {
  notification: AppNotification;
  /** Left out when there is nothing to open nor to mark as read. */
  onPress?: () => void;
}

function NotifRow({ notification: n, onPress }: NotifRowProps) {
  const { t } = useTranslation();
  const isUnread = !n.readAt;
  const when = relativeTime(n.createdAt, t);
  const read = `${n.title}. ${n.body} ${when}`;

  const content = (
    <>
      {/* Type indicator dot */}
      <View
        style={{
          marginTop: 4,
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: typeColor(n.type),
          flexShrink: 0,
        }}
      />

      {/* Content */}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            marginBottom: 3,
          }}
        >
          <Text
            style={{
              fontSize: 14,
              fontWeight: isUnread ? '700' : '600',
              color: colors.ink[900],
              flex: 1,
              marginEnd: 8,
            }}
          >
            {n.title}
          </Text>
          <Text style={{ fontSize: 11, lineHeight: 17, color: colors.ink[500], flexShrink: 0 }}>
            {when}
          </Text>
        </View>

        <Text
          style={{
            fontSize: 12,
            color: isUnread ? colors.ink[700] : colors.ink[500],
            lineHeight: 17,
          }}
        >
          {n.body}
        </Text>
      </View>
    </>
  );

  const style = {
    backgroundColor: isUnread ? 'rgba(242,104,63,0.06)' : colors.white,
    borderRadius: radius.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderColor: isUnread ? 'rgba(242,104,63,0.2)' : colors.line,
  } as const;

  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={isUnread ? `${t('notifications.isUnread')} ${read}` : read}
      style={style}
    >
      {content}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const inbox = useNotifications();
  const { data: notifications, refetch } = inbox;
  const refreshControl = useRefreshControl(refetch);
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();
  const openNotification = useOpenNotification();

  function open(n: AppNotification, route: Href | null) {
    if (!n.readAt) markRead.mutate(n.id);
    if (route) openNotification(route);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 24 }}
      refreshControl={refreshControl}
    >
      {/* Header */}
      <View style={{ padding: 20, paddingBottom: 12 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <Text
            accessibilityRole="header"
            style={{ fontSize: 22, fontWeight: '700', color: colors.ink[900] }}
          >
            {t('notifications.title')}
          </Text>
          {notifications?.some((n) => !n.readAt) ? (
            <Pressable
              onPress={() => markAllRead.mutate()}
              accessibilityRole="button"
              hitSlop={8}
              style={{
                backgroundColor: theme.primary,
                borderRadius: radius.md,
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <Text style={{ color: theme.onPrimary, fontSize: 12, fontWeight: '700' }}>
                {t('notifications.markAllRead')}
              </Text>
            </Pressable>
          ) : null}
        </View>
        <Refusal error={markAllRead.error ?? markRead.error} />
      </View>

      {!notifications && inbox.isError ? (
        <ErrorState
          message={t('notifications.notLoaded')}
          onRetry={() => void refetch()}
        />
      ) : !notifications ? (
        <View
          style={{ paddingHorizontal: 16, gap: 8 }}
          accessibilityRole="progressbar"
          accessibilityLabel={t('notifications.loading')}
        >
          <NotifSkeleton />
          <NotifSkeleton />
          <NotifSkeleton />
          <NotifSkeleton />
          <NotifSkeleton />
        </View>
      ) : notifications.length === 0 ? (
        <EmptyState
          picture={SPOTS['tout-est-lu']}
          title={t('notifications.none')}
          description={t('notifications.noneText')}
        />
      ) : (
        <View style={{ paddingHorizontal: 16, gap: 8 }}>
          {notifications.map((n) => {
            const route = knownScreen(n.destination?.mobile);
            const canPress = !!route || !n.readAt;
            return (
              <NotifRow
                key={n.id}
                notification={n}
                onPress={canPress ? () => open(n, route) : undefined}
              />
            );
          })}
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
      )}
    </ScrollView>
  );
}
