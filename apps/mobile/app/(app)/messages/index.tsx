import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  EmptyState,
  ErrorState,
  Fab,
  Skeleton,
  colors,
  radius,
  useTheme,
} from '@klasso/ui-mobile';
import { isoDateIn } from '@ecole-saas/shared';
import { SectionHeading } from '@/components/ui/section-heading';
import { useAuthStore } from '@/lib/auth/store';
import {
  fullNameOf,
  otherParticipant,
  useConversations,
  type Conversation,
} from '@/lib/api/messaging';
import { clockTimeIn, formatDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { useScreenFocus } from '@/lib/use-screen-focus';
import { SPOTS } from '@/lib/illustrations';

const AVATAR_COLORS = ['#f2683f', '#60a5fa', '#34d399', '#f87171', '#a78bfa', '#fb923c', '#38bdf8', '#4ade80'];

/** The time of a message of today, else its day. */
function formatTime(instant: string, timeZone: string): string {
  const at = new Date(instant);
  const day = isoDateIn(timeZone, at);
  if (day === isoDateIn(timeZone)) return clockTimeIn(timeZone, at);
  return formatDay(day, { day: '2-digit', month: '2-digit' });
}

function avatarColor(id: string): string {
  return AVATAR_COLORS[(id.charCodeAt(0) || 0) % AVATAR_COLORS.length];
}

function ThreadRow({ conv, meId }: { conv: Conversation; meId?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const timeZone = useSchoolTimeZone();
  const other = otherParticipant(conv, meId);
  if (!other) return null;
  const name = fullNameOf(other);
  const preview = conv.lastMessage?.body ?? t('conversations.notStarted');
  const unread = conv.unreadCount;
  const spoken = [t('conversations.withPerson', { name })];
  if (unread > 0) spoken.push(t('conversations.unread', { count: unread }));
  const color = avatarColor(other.userId);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/(app)/messages/[id]', params: { id: conv.id, name } })}
      accessibilityRole="button"
      accessibilityLabel={listOf(spoken)}
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderWidth: 1,
        borderColor: unread > 0 ? 'rgba(242,104,63,0.25)' : colors.line,
        marginBottom: 8,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: color + '1a',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1.5,
          borderColor: color + '40',
        }}
      >
        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink[700] }}>
          {other.firstName.charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
          <Text
            style={{
              fontSize: 14,
              fontWeight: unread > 0 ? '700' : '600',
              color: colors.ink[900],
              flex: 1,
              marginEnd: 8,
            }}
            numberOfLines={1}
          >
            {name}
          </Text>
          <Text style={{ fontSize: 11, color: colors.ink[500] }}>
            {formatTime(conv.updatedAt, timeZone)}
          </Text>
        </View>
        {other.active ? null : (
          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[700] }}>
            {t('conversations.hasLeft')}
          </Text>
        )}
        <Text
          style={{ fontSize: 12, color: unread > 0 ? colors.ink[700] : colors.ink[500] }}
          numberOfLines={1}
        >
          {preview}
        </Text>
      </View>
      {unread > 0 ? (
        <View
          style={{
            minWidth: 20,
            height: 20,
            paddingHorizontal: 6,
            borderRadius: 10,
            backgroundColor: theme.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 10, fontWeight: '700', color: theme.onPrimary }}>{unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function AnnouncementsLink() {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={() => router.push('/(app)/messages/announcements')}
      accessibilityRole="button"
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderWidth: 1,
        borderColor: colors.line,
        marginBottom: 16,
      }}
    >
      <Ionicons name="megaphone-outline" size={20} color={colors.ambre[700]} />
      <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink[900] }}>
        {t('announcements.ofSchool')}
      </Text>
    </Pressable>
  );
}

export default function MessagesScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const meId = useAuthStore((s) => s.user?.id);
  const { data, isError, refetch } = useConversations(useScreenFocus());
  const refreshControl = useRefreshControl(refetch);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 96 }}
      >
        <View style={{ marginBottom: 16 }}>
          <SectionHeading section="messages" title={t('conversations.title')} />
        </View>
        <AnnouncementsLink />

      {!data && isError ? (
        <ErrorState
          message={t('conversations.notLoaded')}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : !data ? (
        <View
          style={{ gap: 8 }}
          accessibilityRole="progressbar"
          accessibilityLabel={t('conversations.loading')}
        >
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={72} radius={radius.lg} />
          ))}
        </View>
      ) : data.items.length === 0 ? (
        <EmptyState
          picture={SPOTS['aucun-message']}
          title={t('conversations.none')}
          description={t('conversations.noneText')}
        />
      ) : (
        data.items.map((c) => <ThreadRow key={c.id} conv={c} meId={meId} />)
      )}
      </ScrollView>

      <Fab
        label={t('conversations.new')}
        extended
        onPress={() => router.push('/(app)/messages/new')}
      />
    </View>
  );
}
