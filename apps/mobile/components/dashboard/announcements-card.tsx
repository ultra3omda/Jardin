import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon, Text, semantic } from '@klasso/ui-mobile';
import { Written } from '@/components/ui/written';
import type { DashboardAnnouncement } from '@/lib/api/dashboard';
import { ANNOUNCEMENTS_SCREEN } from '@/lib/open-screen';
import { SectionCard } from './section-card';

/** Kept here, so that the icon is not drawn again with the card. */
const BESIDE_THE_FIRST_LINE = { marginTop: 2 };

interface AnnouncementsCardProps {
  announcements: DashboardAnnouncement[];
  /** As many as the first screen of this reader shows; all of those the API gives by default. */
  most?: number;
}

/** The last things that the school announced. Nothing when it announced nothing. */
export function AnnouncementsCard({ announcements, most }: AnnouncementsCardProps) {
  const { t } = useTranslation();
  if (announcements.length === 0) return null;
  return (
    <SectionCard
      title={t('announcements.title')}
      link={{ label: t('home.viewAnnouncements'), route: ANNOUNCEMENTS_SCREEN }}
    >
      {announcements.slice(0, most).map(({ title, date }, index) => (
        <View
          key={index}
          accessible
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 12,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: semantic.hairline,
          }}
        >
          <Icon name="megaphone" tone="muted" style={BESIDE_THE_FIRST_LINE} />
          <View style={{ flex: 1 }}>
            <Written numberOfLines={2}>{title}</Written>
            {/* Already written by the API, in digits. */}
            <Text variant="hint" tone="muted">
              {date}
            </Text>
          </View>
        </View>
      ))}
    </SectionCard>
  );
}
