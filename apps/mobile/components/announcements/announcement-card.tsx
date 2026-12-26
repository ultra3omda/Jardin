import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Icon, StatusChip, Text } from '@klasso/ui-mobile';
import { isoDateIn } from '@ecole-saas/shared';
import { OutsideLink } from '@/components/ui/outside-link';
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
  const published = formatDay(isoDateIn(timeZone, new Date(publishAt)), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <Card style={{ gap: 8, marginBottom: 12 }}>
      <Text variant="cardTitle" accessibilityRole="header">
        {title}
      </Text>
      {planned ? (
        <StatusChip
          role="info"
          label={t('announcements.plannedFor', { moment: formatMoment(publishAt, timeZone) })}
        />
      ) : null}
      <WrittenText variant="body">{body}</WrittenText>
      {attachmentUrl && WEB_ADDRESS.test(attachmentUrl) ? (
        <DocumentLink url={attachmentUrl} of={title} />
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
        {showAudience ? (
          <Detail>
            {t('common.labelled', {
              label: t('announcements.readers'),
              value: t(`announcements.audiences.${audience}`),
            })}
          </Detail>
        ) : null}
        {planned ? null : <Detail>{published}</Detail>}
        <Detail>{authorName}</Detail>
      </View>
      {children}
    </Card>
  );
}

function Detail({ children }: { children: string }) {
  return (
    <Text variant="hint" tone="muted">
      {children}
    </Text>
  );
}

/** A circular comes with its document: the icon says so before the words do. */
function DocumentLink({ url, of }: { url: string; of: string }) {
  const { t } = useTranslation();
  return (
    <OutsideLink
      address={url}
      accessibilityLabel={t('announcements.openDocumentOf', { title: of })}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 8,
        minHeight: 48,
      }}
    >
      <Icon name="document" tone="action" />
      <Text variant="hintStrong" tone="action" style={{ textDecorationLine: 'underline' }}>
        {t('announcements.openDocument')}
      </Text>
    </OutsideLink>
  );
}
