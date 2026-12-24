import { Ionicons } from '@expo/vector-icons';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { announcementsFor, useAnnouncements, type Announcement } from '@/lib/api/announcements';
import { useAuthStore } from '@/lib/auth/store';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** The API stores any text there; opening something else could run a script in the browser. */
const WEB_ADDRESS = /^https?:\/\//;

function publicationDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** What the school announces, for everyone to read. Publishing is in manage/announcements. */
export default function AnnouncementsScreen() {
  const role = useAuthStore((s) => s.user?.role);
  const { data, isError, refetch } = useAnnouncements();
  const refreshControl = useRefreshControl(refetch);
  const announcements = data && announcementsFor(role, data.items);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 10 }}
      refreshControl={refreshControl}
    >
      {!announcements && isError ? (
        <ErrorState message="Impossible de charger les annonces." onRetry={() => void refetch()} />
      ) : !announcements ? (
        <View
          style={{ gap: 10 }}
          accessibilityRole="progressbar"
          accessibilityLabel="Chargement des annonces"
        >
          <Skeleton height={96} radius={radius.lg} />
          <Skeleton height={96} radius={radius.lg} />
          <Skeleton height={96} radius={radius.lg} />
        </View>
      ) : announcements.length === 0 ? (
        <EmptyState
          icon="megaphone-outline"
          title="Aucune annonce"
          description="Les annonces de l'établissement apparaîtront ici."
        />
      ) : (
        announcements.map((a) => <AnnouncementCard key={a.id} announcement={a} />)
      )}
    </ScrollView>
  );
}

function AnnouncementCard({ announcement: a }: { announcement: Announcement }) {
  const attachmentUrl = WEB_ADDRESS.test(a.attachmentUrl ?? '') ? a.attachmentUrl : null;
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
      >
        {a.title}
      </Text>
      <Text style={{ fontSize: 14, lineHeight: 20, color: colors.ink[700], marginTop: 4 }}>
        {a.body}
      </Text>
      {attachmentUrl ? (
        <Pressable
          onPress={() => void Linking.openURL(attachmentUrl)}
          accessibilityRole="link"
          accessibilityLabel={`Ouvrir le document de « ${a.title} »`}
          hitSlop={8}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}
        >
          <Ionicons name="document-attach-outline" size={16} color={colors.ambre[700]} />
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ambre[700] }}>
            Ouvrir le document
          </Text>
        </Pressable>
      ) : null}
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 8 }}>
        {publicationDate(a.publishAt)} · {a.authorName}
      </Text>
    </View>
  );
}
