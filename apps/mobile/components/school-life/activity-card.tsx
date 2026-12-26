import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import {
  activityCategoryColor,
  activityCategoryLabel,
  openActivityReport,
  type Activity,
  type ActivityCategory,
  type ActivityReport,
} from '@/lib/api/activities';
import { savesDocuments } from '@/lib/api/documents';
import { SCENES, type SceneName } from '@/lib/illustrations';
import { formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';
import { StatusChip } from './status-chip';

const THUMB_SIZE = 72;
const CARD_PADDING = 14;
/** Width over height of the pictures of the categories. */
const BANNER_SHAPE = 1600 / 905;

/** The picture drawn for a category. One that has none shows its coloured name alone. */
const CATEGORY_PICTURES: Partial<Record<ActivityCategory, SceneName>> = {
  ART: 'activite-art',
  MUSIC: 'activite-musique',
  SPORT: 'activite-sport',
  OUTING: 'activite-sortie',
};

interface ActivityCardProps {
  activity: Activity;
  /** What the staff can do with it; left out, the card is only read. */
  actions?: ReactNode;
}

/** An activity with its report, as the parents read it. */
export function ActivityCard({ activity, actions }: ActivityCardProps) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const { name, category, scheduledAt, location, description, report } = activity;
  const { className, durationMin, participantCount } = activity;
  const date = scheduledAt ? formatMoment(scheduledAt, timeZone) : t('activities.dateToCome');
  const facts = [
    className,
    durationMin ? t('activities.minutes', { minutes: durationMin }) : null,
    t('activities.participantCount', { count: participantCount }),
  ];
  const picture = CATEGORY_PICTURES[category];
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        marginBottom: 12,
        overflow: 'hidden',
      }}
    >
      {picture ? (
        <Image
          source={SCENES[picture]}
          resizeMode="cover"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{ width: '100%', aspectRatio: BANNER_SHAPE }}
        />
      ) : null}
      <View style={{ padding: CARD_PADDING }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <StatusChip
            label={activityCategoryLabel(category)}
            color={activityCategoryColor(category)}
          />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 12, color: colors.ink[500] }}>{date}</Text>
          </View>
        </View>

        <Text
          accessibilityRole="header"
          style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginTop: 8 }}
        >
          {name}
        </Text>
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
          {facts.filter(Boolean).join(' · ')}
        </Text>
        {location ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
            <Ionicons name="location-outline" size={13} color={colors.ink[500]} />
            <Text style={{ fontSize: 12, color: colors.ink[500] }}>{location}</Text>
          </View>
        ) : null}
        {description ? (
          <WrittenText style={{ fontSize: 13, color: colors.ink[700], marginTop: 6, lineHeight: 18 }}>
            {description}
          </WrittenText>
        ) : null}

        {report ? <Report activity={activity} report={report} /> : null}
        {actions}
      </View>
    </View>
  );
}

function Report({ activity, report }: { activity: Activity; report: ActivityReport }) {
  const { t } = useTranslation();
  return (
    <View style={{ marginTop: 10 }}>
      {/* The API never gives a parent a report that is not shared: only the staff reads this. */}
      {report.visibleToParent ? null : (
        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[500], marginBottom: 6 }}>
          {t('activities.notShared')}
        </Text>
      )}
      <WrittenText style={{ fontSize: 13, color: colors.ink[700], lineHeight: 18 }}>
        {report.summary}
      </WrittenText>
      {report.photoUrls.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {report.photoUrls.map((url, index) => (
            <Image
              key={url}
              source={{ uri: url }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={t('activities.photo', { number: index + 1, name: activity.name })}
              style={{
                width: THUMB_SIZE,
                height: THUMB_SIZE,
                borderRadius: radius.md,
                backgroundColor: colors.paper[50],
              }}
            />
          ))}
        </View>
      ) : null}
      <PdfButton activity={activity} />
    </View>
  );
}

function PdfButton({ activity }: { activity: Activity }) {
  const { t } = useTranslation();
  const [isOpening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSaved = savesDocuments();

  async function open() {
    setError(null);
    setOpening(true);
    try {
      await openActivityReport(activity);
    } catch (cause) {
      setError(t('activities.reportNotOpened', { reason: (cause as Error).message }));
    } finally {
      setOpening(false);
    }
  }

  return (
    <>
      <Pressable
        onPress={() => void open()}
        disabled={isOpening}
        accessibilityRole="button"
        aria-busy={isOpening}
        accessibilityLabel={t(isSaved ? 'activities.downloadReportOf' : 'activities.seeReportOf', {
          name: activity.name,
        })}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          alignSelf: 'flex-start',
          minHeight: 44,
          marginTop: 12,
          paddingHorizontal: 12,
          borderRadius: 8,
          backgroundColor: colors.ambre[50],
          borderWidth: 1,
          borderColor: colors.ambre[100],
          opacity: isOpening ? 0.6 : 1,
        }}
      >
        {isOpening ? (
          <ActivityIndicator size="small" color={colors.action} />
        ) : (
          <Ionicons name="document-text-outline" size={16} color={colors.action} />
        )}
        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.action }}>
          {t(isSaved ? 'activities.downloadReport' : 'activities.seeReport')}
        </Text>
      </Pressable>
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 12, color: colors.danger, marginTop: 8 }}
        >
          {error}
        </Text>
      ) : null}
    </>
  );
}
