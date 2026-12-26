import { RADIUS_PX } from '@ecole-saas/shared';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, View, type ViewStyle } from 'react-native';

import { Button, Icon, Text, semantic } from '@klasso/ui-mobile';
import { CategoryTag } from '@/components/ui/category-tag';
import { Written } from '@/components/ui/written';
import {
  activityCategoryIcon,
  activityCategoryLabel,
  openActivityReport,
  type Activity,
  type ActivityCategory,
  type ActivityReport,
} from '@/lib/api/activities';
import { savesDocuments } from '@/lib/api/documents';
import { SCENES, type SceneName } from '@/lib/illustrations';
import { formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';

const THUMB_SIZE = 72;
const CARD_PADDING = 16;
/** Next to a hint of 14 px. */
const HINT_ICON = 16;
/** Width over height of the pictures of the categories. */
const BANNER_SHAPE = 1600 / 905;

/** The picture drawn for a category. One that has none shows its name alone. */
const CATEGORY_PICTURES: Partial<Record<ActivityCategory, SceneName>> = {
  ART: 'activite-art',
  MUSIC: 'activite-musique',
  SPORT: 'activite-sport',
  OUTING: 'activite-sortie',
};

/** Flat, with a hairline: the picture goes to its edges, hence not a `Card`, which has a margin. */
const CARD: ViewStyle = {
  backgroundColor: semantic.card,
  borderRadius: RADIUS_PX.container,
  borderWidth: 1,
  borderColor: semantic.hairline,
  marginBottom: 16,
  overflow: 'hidden',
};

interface ActivityCardProps {
  activity: Activity;
  /** What the staff can do with it; left out, the card is only read. */
  actions?: ReactNode;
}

/** An activity with its report, as the parents read it. */
export function ActivityCard({ activity, actions }: ActivityCardProps) {
  const { name, category, description, report } = activity;
  const picture = CATEGORY_PICTURES[category];
  return (
    <View style={CARD}>
      {picture ? (
        // The frame gives the shape: a browser would give the picture the height of its file.
        <View style={{ width: '100%', aspectRatio: BANNER_SHAPE }}>
          <Image
            source={SCENES[picture]}
            resizeMode="cover"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={{ width: '100%', height: '100%' }}
          />
        </View>
      ) : null}
      <View style={{ padding: CARD_PADDING }}>
        <CategoryTag
          icon={activityCategoryIcon(category)}
          label={activityCategoryLabel(category)}
        />
        <Text variant="cardTitle" accessibilityRole="header" style={{ marginTop: 8 }}>
          {name}
        </Text>
        <Facts activity={activity} />
        {description ? <Written style={{ marginTop: 8 }}>{description}</Written> : null}

        {report ? <Report activity={activity} report={report} /> : null}
        {actions}
      </View>
    </View>
  );
}

/** When, for whom, for how long and where. */
function Facts({ activity }: { activity: Activity }) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const { scheduledAt, location, className, durationMin, participantCount } = activity;
  const date = scheduledAt ? formatMoment(scheduledAt, timeZone) : t('activities.dateToCome');
  const facts = [
    className,
    durationMin ? t('activities.minutes', { minutes: durationMin }) : null,
    t('activities.participantCount', { count: participantCount }),
  ];
  return (
    <View style={{ gap: 2, marginTop: 2 }}>
      <Text variant="hint" tone="muted">
        {date}
      </Text>
      <Text variant="hint" tone="muted">
        {facts.filter(Boolean).join(' · ')}
      </Text>
      {location ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="location" size={HINT_ICON} tone="muted" />
          <Text variant="hint" tone="muted" style={{ flex: 1 }}>
            {location}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function Report({ activity, report }: { activity: Activity; report: ActivityReport }) {
  const { t } = useTranslation();
  return (
    <View style={{ marginTop: 12 }}>
      {/* The API never gives a parent a report that is not shared: only the staff reads this. */}
      {report.visibleToParent ? null : (
        <Text variant="hintStrong" tone="muted" style={{ marginBottom: 6 }}>
          {t('activities.notShared')}
        </Text>
      )}
      <Written>{report.summary}</Written>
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
                borderRadius: RADIUS_PX.control,
                backgroundColor: semantic.sunken,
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
      <View style={{ alignSelf: 'flex-start', marginTop: 12 }}>
        <Button
          label={t(isSaved ? 'activities.downloadReport' : 'activities.seeReport')}
          accessibilityLabel={t(
            isSaved ? 'activities.downloadReportOf' : 'activities.seeReportOf',
            { name: activity.name },
          )}
          variant="secondary"
          loading={isOpening}
          onPress={() => void open()}
        />
      </View>
      {error ? (
        <Text variant="hint" tone="negative" accessibilityRole="alert" style={{ marginTop: 8 }}>
          {error}
        </Text>
      ) : null}
    </>
  );
}
