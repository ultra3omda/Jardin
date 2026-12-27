import { RADIUS_PX } from '@ecole-saas/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, View } from 'react-native';

import { Card, Icon, Text, semantic } from '@klasso/ui-mobile';
import { CategoryTag } from '@/components/ui/category-tag';
import { OutsideLink } from '@/components/ui/outside-link';
import { Written } from '@/components/ui/written';
import { categoryOf, type Observation, type ObservationMedia } from '@/lib/api/observations';
import { formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';
import { isWebAddress } from './web-address';

interface ObservationCardProps {
  observation: Observation;
  /** What the staff can do with it; left out, the card is only read. */
  actions?: ReactNode;
}

/** An observation, as the parents read it. */
export function ObservationCard({ observation, actions }: ObservationCardProps) {
  const timeZone = useSchoolTimeZone();
  const { title, studentName, authorName, content, observedAt } = observation;
  return (
    <Card style={{ marginBottom: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Text variant="hintStrong" tone="muted" style={{ flexGrow: 1, flexShrink: 1 }}>
          {studentName}
        </Text>
        <CategoryTag {...categoryOf(observation)} />
      </View>
      <Text variant="cardTitle" accessibilityRole="header" style={{ marginTop: 8 }}>
        {title}
      </Text>
      <Text variant="hint" tone="muted" style={{ marginTop: 2 }}>
        {[formatMoment(observedAt, timeZone), authorName].filter(Boolean).join(' · ')}
      </Text>
      <Written style={{ marginTop: 8 }}>{content}</Written>
      <MediaLinks observation={observation} />
      {actions}
    </Card>
  );
}

const THUMB_SIZE = 72;
const PLAY_SIZE = 28;

/** Each opens on its own, where it can be enlarged and kept. */
function MediaLinks({ observation: { title, media } }: { observation: Observation }) {
  const { t } = useTranslation();
  const shown = media.filter(({ url }) => isWebAddress(url));
  if (shown.length === 0) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
      {shown.map((one, index) => (
        <OutsideLink
          key={one.id}
          address={one.url}
          accessibilityLabel={t(one.kind === 'PHOTO' ? 'observations.photo' : 'observations.film', {
            number: index + 1,
            title,
          })}
          style={{
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            borderRadius: RADIUS_PX.control,
            overflow: 'hidden',
            backgroundColor: semantic.sunken,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Thumbnail media={one} />
        </OutsideLink>
      ))}
    </View>
  );
}

function Thumbnail({ media: { kind, url } }: { media: ObservationMedia }) {
  return kind === 'PHOTO' ? (
    <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} />
  ) : (
    <Icon name="play" size={PLAY_SIZE} tone="muted" />
  );
}
