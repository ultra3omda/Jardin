import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Card,
  EmptyState,
  ErrorState,
  Fab,
  ICON_SIZE,
  Icon,
  Skeleton,
  Text,
  semantic,
} from '@klasso/ui-mobile';
import { PersonMark } from '@/components/messages/person-mark';
import { Coming } from '@/components/ui/coming';
import { SectionHeading } from '@/components/ui/section-heading';
import { UnreadPill } from '@/components/ui/unread-pill';
import { useAuthStore } from '@/lib/auth/store';
import {
  fullNameOf,
  otherParticipant,
  useConversations,
  type Conversation,
} from '@/lib/api/messaging';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { SPOTS } from '@/lib/illustrations';
import { lastTime } from '@/lib/messaging/last-time';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { useScreenFocus } from '@/lib/use-screen-focus';

/** A row a parent reads at arm's length (MASTER.md § 3). */
const ROW_HEIGHT = 64;
/** Keeps the last conversation above the floating button. */
const ROOM_FOR_BUTTON = 96;
const PLACEHOLDERS = [0, 1, 2, 3];

const ROW: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  minHeight: ROW_HEIGHT,
  paddingVertical: 12,
};

function ThreadRow({ conv, meId }: { conv: Conversation; meId?: string }) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const other = otherParticipant(conv, meId);
  if (!other) return null;
  const name = fullNameOf(other);
  const preview = conv.lastMessage?.body ?? t('conversations.notStarted');
  const unread = conv.unreadCount;
  const isUnread = unread > 0;
  const spoken = [t('conversations.withPerson', { name })];
  if (isUnread) spoken.push(t('conversations.unread', { count: unread }));

  return (
    <Card
      onPress={() =>
        router.push({ pathname: '/(app)/messages/[id]', params: { id: conv.id, name } })
      }
      accessibilityLabel={listOf(spoken)}
      style={ROW}
    >
      <PersonMark firstName={other.firstName} lastName={other.lastName} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          {/* What is not read yet is in bold, with its counter: never on a coloured background. */}
          <Text variant={isUnread ? 'cardTitle' : 'body'} numberOfLines={1} style={{ flex: 1 }}>
            {name}
          </Text>
          <Text variant="hint" tone="muted">
            {lastTime(conv.updatedAt, timeZone)}
          </Text>
        </View>
        {other.active ? null : (
          <Text variant="hint" tone="muted">
            {t('conversations.hasLeft')}
          </Text>
        )}
        <Text variant="hint" tone={isUnread ? 'default' : 'muted'} numberOfLines={1}>
          {preview}
        </Text>
      </View>
      {isUnread ? <UnreadPill count={unread} /> : null}
    </Card>
  );
}

function AnnouncementsLink() {
  const { t } = useTranslation();
  return (
    <Card
      onPress={() => router.push('/(app)/messages/announcements')}
      style={{ ...ROW, marginBottom: 24 }}
    >
      <Icon name="megaphone" size={ICON_SIZE.button} tone="action" />
      <Text variant="cardTitle" style={{ flex: 1 }}>
        {t('announcements.ofSchool')}
      </Text>
      <Icon name="forward" tone="muted" />
    </Card>
  );
}

interface ConversationsProps {
  list: ReturnType<typeof useConversations>;
  meId?: string;
}

/** Loading, failed, empty or there: never one for another. */
function Conversations({ list: { data, isError, refetch }, meId }: ConversationsProps) {
  const { t } = useTranslation();
  if (!data && isError) {
    return <ErrorState message={t('conversations.notLoaded')} onRetry={() => void refetch()} />;
  }
  if (!data) {
    return (
      <Coming label={t('conversations.loading')}>
        {PLACEHOLDERS.map((placeholder) => (
          <Skeleton key={placeholder} height={ROW_HEIGHT} shape="block" />
        ))}
      </Coming>
    );
  }
  if (data.items.length === 0) {
    return (
      <EmptyState
        picture={SPOTS['aucun-message']}
        title={t('conversations.none')}
        description={t('conversations.noneText')}
      />
    );
  }
  return (
    <View style={{ gap: 8 }}>
      {data.items.map((conversation) => (
        <ThreadRow key={conversation.id} conv={conversation} meId={meId} />
      ))}
    </View>
  );
}

export default function MessagesScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const meId = useAuthStore((s) => s.user?.id);
  const conversations = useConversations(useScreenFocus());
  const refreshControl = useRefreshControl(conversations.refetch);
  const writeNew = () => router.push('/(app)/messages/new');

  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{
          padding: 16,
          paddingTop: insets.top + 16,
          paddingBottom: ROOM_FOR_BUTTON,
        }}
      >
        <SectionHeading section="messages" title={t('conversations.title')} />
        <AnnouncementsLink />

        <Conversations list={conversations} meId={meId} />
      </ScrollView>

      <Fab label={t('conversations.new')} extended onPress={writeNew} />
    </View>
  );
}
