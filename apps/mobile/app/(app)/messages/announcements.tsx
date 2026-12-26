import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { AnnouncementCard } from '@/components/announcements/announcement-card';
import { SearchableList } from '@/components/ui/searchable-list';
import { useAnnouncements } from '@/lib/api/announcements';
import { useAuthStore } from '@/lib/auth/store';
import { SPOTS } from '@/lib/illustrations';

/** What the school announces, for everyone to read. Publishing is in manage/announcements. */
export default function AnnouncementsScreen() {
  const { t } = useTranslation();
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  const list = useAnnouncements();

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <SearchableList
        list={list}
        counted={(count) => t('announcements.count', { count })}
        empty={{
          picture: SPOTS['aucune-annonce'],
          title: t('announcements.none'),
          description: t('announcements.noneForReaders'),
        }}
        loadError={t('announcements.notLoaded')}
        renderItem={(announcement) => (
          <AnnouncementCard announcement={announcement} showAudience={!isParent} />
        )}
      />
    </View>
  );
}
