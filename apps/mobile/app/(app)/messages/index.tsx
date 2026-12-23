import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  EmptyState,
  ErrorState,
  Fab,
  Skeleton,
  colors,
  fonts,
  radius,
  useTheme,
} from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { otherParticipant, useConversations, type Conversation } from '@/lib/api/messaging';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { useScreenFocus } from '@/lib/use-screen-focus';

const AVATAR_COLORS = ['#f2683f', '#60a5fa', '#34d399', '#f87171', '#a78bfa', '#fb923c', '#38bdf8', '#4ade80'];

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  }
  return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1).toString().padStart(2, '0')}`;
}

function avatarColor(id: string): string {
  return AVATAR_COLORS[(id.charCodeAt(0) || 0) % AVATAR_COLORS.length];
}

function unreadLabel(count: number): string {
  if (count === 0) return '';
  return count === 1 ? ', 1 message non lu' : `, ${count} messages non lus`;
}

function ThreadRow({ conv, meId }: { conv: Conversation; meId?: string }) {
  const theme = useTheme();
  const other = otherParticipant(conv, meId);
  if (!other) return null;
  const name = `${other.firstName} ${other.lastName}`.trim();
  const preview = conv.lastMessage?.body ?? 'Nouvelle conversation';
  const unread = conv.unreadCount;
  const color = avatarColor(other.userId);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/(app)/messages/[id]', params: { id: conv.id, name } })}
      accessibilityRole="button"
      accessibilityLabel={`Conversation avec ${name}${unreadLabel(unread)}`}
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderWidth: 1,
        borderColor: unread > 0 ? 'rgba(242,104,63,0.25)' : colors.paper[100],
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
              marginRight: 8,
            }}
            numberOfLines={1}
          >
            {name}
          </Text>
          <Text style={{ fontSize: 11, color: colors.ink[500] }}>{formatTime(conv.updatedAt)}</Text>
        </View>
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
        borderColor: colors.paper[100],
        marginBottom: 16,
      }}
    >
      <Ionicons name="megaphone-outline" size={20} color={colors.ambre[700]} />
      <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink[900] }}>
        Annonces de l'établissement
      </Text>
    </Pressable>
  );
}

export default function MessagesScreen() {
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
        <Text style={{ fontSize: 24, fontFamily: fonts.displayBold, color: colors.ink[900], marginBottom: 16 }}>
          Messages
        </Text>
        <AnnouncementsLink />

      {!data && isError ? (
        <ErrorState
          message="Impossible de charger les conversations."
          onRetry={() => {
            void refetch();
          }}
        />
      ) : !data ? (
        <View
          style={{ gap: 8 }}
          accessibilityRole="progressbar"
          accessibilityLabel="Chargement des conversations"
        >
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={72} radius={radius.lg} />
          ))}
        </View>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon="chatbubbles-outline"
          title="Aucune conversation"
          description="Vos échanges avec l'équipe apparaîtront ici."
        />
      ) : (
        data.items.map((c) => <ThreadRow key={c.id} conv={c} meId={meId} />)
      )}
      </ScrollView>

      <Fab label="Nouvelle conversation" extended onPress={() => router.push('/(app)/messages/new')} />
    </View>
  );
}
