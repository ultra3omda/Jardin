import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import type { DashboardAnnouncement } from '@/lib/api/dashboard';
import { ANNOUNCEMENTS_SCREEN } from '@/lib/open-screen';
import { SectionCard } from './section-card';

/** The last things that the school announced. Nothing when it announced nothing. */
export function AnnouncementsCard({ announcements }: { announcements: DashboardAnnouncement[] }) {
  if (announcements.length === 0) return null;
  return (
    <SectionCard
      title="Annonces"
      link={{ label: 'Voir toutes les annonces', route: ANNOUNCEMENTS_SCREEN }}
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
          <Text style={{ flex: 1, fontSize: 13, color: colors.ink[700] }} numberOfLines={2}>
            {title}
          </Text>
          <Text style={{ fontSize: 12, color: colors.ink[500] }}>{date}</Text>
        </View>
      ))}
    </SectionCard>
  );
}
