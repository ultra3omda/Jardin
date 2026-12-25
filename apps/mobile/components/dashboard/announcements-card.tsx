import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import type { DashboardAnnouncement } from '@/lib/api/dashboard';
import { ANNOUNCEMENTS_SCREEN } from '@/lib/open-screen';
import { SectionCard } from './section-card';

/** The last things that the school announced. Nothing when it announced nothing. */
export function AnnouncementsCard({ announcements }: { announcements: DashboardAnnouncement[] }) {
  const { t } = useTranslation();
  if (announcements.length === 0) return null;
  return (
    <SectionCard
      title={t('announcements.title')}
      link={{ label: t('home.viewAnnouncements'), route: ANNOUNCEMENTS_SCREEN }}
    >
      {announcements.map(({ title, date }, index) => (
        <View
          key={index}
          accessible
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingVertical: 8,
            borderTopWidth: index === 0 ? 0 : 1,
            borderTopColor: colors.line,
          }}
        >
          <Ionicons name="megaphone-outline" size={16} color={colors.ambre[500]} />
          <WrittenText style={{ flex: 1, fontSize: 13, color: colors.ink[700] }} numberOfLines={2}>
            {title}
          </WrittenText>
          {/* Already written by the API, in digits. */}
          <Text style={{ fontSize: 12, color: colors.ink[500] }}>{date}</Text>
        </View>
      ))}
    </SectionCard>
  );
}
