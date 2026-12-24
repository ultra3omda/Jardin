import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { isoDateIn } from '@ecole-saas/shared';
import { WrittenText } from '@/components/ui/written-text';
import { isPlanned, type Announcement } from '@/lib/api/announcements';
import { formatDay, formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';

/** Opening anything else stored there could run a script in the browser. */
const WEB_ADDRESS = /^https?:\/\//;

interface AnnouncementCardProps {
  announcement: Announcement;
  /** Says for whom it is: of use to those who write them, not to the parents. */
  showAudience?: boolean;
  /** What can be done with it. */
  children?: ReactNode;
}

/** An announcement, whole. */
export function AnnouncementCard({
  announcement,
  showAudience = false,
  children,
}: AnnouncementCardProps) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const { title, body, audience, authorName, publishAt, attachmentUrl } = announcement;
  const planned = isPlanned(announcement);

  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
      >
        {title}
      </Text>
      {planned ? (
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ambre[700], marginTop: 2 }}>
          {t('announcements.plannedFor', { moment: formatMoment(publishAt, timeZone) })}
        </Text>
      ) : null}
      <WrittenText style={{ fontSize: 14, lineHeight: 20, color: colors.ink[700], marginTop: 4 }}>
        {body}
      </WrittenText>
      {attachmentUrl && WEB_ADDRESS.test(attachmentUrl) ? (
        <DocumentLink url={attachmentUrl} of={title} />
      ) : null}
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2, marginTop: 8 }}
      >
        {showAudience ? (
          <Detail>
            {t('common.labelled', {
              label: t('announcements.readers'),
              value: t(`announcements.audiences.${audience}`),
            })}
          </Detail>
        ) : null}
        {planned ? null : (
          <Detail>
            {formatDay(isoDateIn(timeZone, new Date(publishAt)), {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </Detail>
        )}
        <Detail>{authorName}</Detail>
      </View>
      {children}
    </View>
  );
}

function Detail({ children }: { children: string }) {
  return <Text style={{ fontSize: 12, color: colors.ink[500] }}>{children}</Text>;
}

function DocumentLink({ url, of }: { url: string; of: string }) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={() => void Linking.openURL(url)}
      accessibilityRole="link"
      accessibilityLabel={t('announcements.openDocumentOf', { title: of })}
      hitSlop={8}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}
    >
      <Ionicons name="document-attach-outline" size={16} color={colors.ambre[700]} />
      <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ambre[700] }}>
        {t('announcements.openDocument')}
      </Text>
    </Pressable>
  );
}
