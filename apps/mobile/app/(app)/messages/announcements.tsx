import { View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { AnnouncementCard } from '@/components/announcements/announcement-card';
import { SearchableList } from '@/components/ui/searchable-list';
import { useAnnouncements } from '@/lib/api/announcements';
import { useAuthStore } from '@/lib/auth/store';

/** What the school announces, for everyone to read. Publishing is in manage/announcements. */
export default function AnnouncementsScreen() {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  const list = useAnnouncements();

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <SearchableList
        list={list}
        counted={(count) => `${count} ${count > 1 ? 'annonces' : 'annonce'}`}
        empty={{
          icon: 'megaphone-outline',
          title: 'Aucune annonce',
          description: "Les annonces de l'établissement apparaîtront ici.",
        }}
        loadError="Impossible de charger les annonces."
        renderItem={(announcement) => (
          <AnnouncementCard announcement={announcement} showAudience={!isParent} />
        )}
      />
    </View>
  );
}
