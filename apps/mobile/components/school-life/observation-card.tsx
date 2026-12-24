import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import { categoryOf, type Observation, type ObservationMedia } from '@/lib/api/observations';
import { formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';
import { StatusChip } from './status-chip';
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
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.ink[700] }}>
          {studentName}
        </Text>
        <StatusChip {...categoryOf(observation)} />
      </View>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginTop: 6 }}
      >
        {title}
      </Text>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 3 }}>
        {[formatMoment(observedAt, timeZone), authorName].filter(Boolean).join(' · ')}
      </Text>
      <WrittenText style={{ fontSize: 13, color: colors.ink[700], lineHeight: 19, marginTop: 8 }}>
        {content}
      </WrittenText>
      <MediaLinks observation={observation} />
      {actions}
    </View>
  );
}

const THUMB_SIZE = 72;

/** Each opens on its own, where it can be enlarged and kept. */
function MediaLinks({ observation: { title, media } }: { observation: Observation }) {
  const { t } = useTranslation();
  const shown = media.filter(({ url }) => isWebAddress(url));
  if (shown.length === 0) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
      {shown.map((one, index) => (
        <Pressable
          key={one.id}
          onPress={() => void Linking.openURL(one.url)}
          accessibilityRole="link"
          accessibilityLabel={t(one.kind === 'PHOTO' ? 'observations.photo' : 'observations.film', {
            number: index + 1,
            title,
          })}
          style={{
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            borderRadius: radius.md,
            overflow: 'hidden',
            backgroundColor: colors.paper[100],
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Thumbnail media={one} />
        </Pressable>
      ))}
    </View>
  );
}

function Thumbnail({ media: { kind, url } }: { media: ObservationMedia }) {
  return kind === 'PHOTO' ? (
    <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} />
  ) : (
    <Ionicons name="play-circle-outline" size={28} color={colors.ink[500]} />
  );
}
