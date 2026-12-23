import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import {
  activityCategoryColor,
  activityCategoryLabel,
  openActivityReportPdf,
  type Activity,
  type ActivityReport,
} from '@/lib/api/activities';
import { formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';

const THUMB_SIZE = 72;

interface ActivityCardProps {
  activity: Activity;
  /** What the staff can do with it; left out, the card is only read. */
  actions?: ReactNode;
}

/** An activity with its report, as the parents read it. */
export function ActivityCard({ activity, actions }: ActivityCardProps) {
  const timeZone = useSchoolTimeZone();
  const { name, category, scheduledAt, location, description, report } = activity;
  const accent = activityCategoryColor(category);
  const date = scheduledAt ? formatMoment(scheduledAt, timeZone) : 'Date à définir';
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View
          style={{
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 6,
            backgroundColor: accent + '18',
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '700', color: accent }}>
            {activityCategoryLabel(category)}
          </Text>
        </View>
        <Text style={{ flex: 1, fontSize: 12, color: colors.ink[500], textAlign: 'right' }}>
          {date}
        </Text>
      </View>

      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginTop: 8 }}
      >
        {name}
      </Text>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
        {factsOf(activity)}
      </Text>
      {location ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
          <Ionicons name="location-outline" size={13} color={colors.ink[500]} />
          <Text style={{ fontSize: 12, color: colors.ink[500] }}>{location}</Text>
        </View>
      ) : null}
      {description ? (
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 6, lineHeight: 18 }}>
          {description}
        </Text>
      ) : null}

      {report ? <Report activity={activity} report={report} /> : null}
      {actions}
    </View>
  );
}

function factsOf({ className, durationMin, participantCount }: Activity): string {
  const participants = `${participantCount} participant${participantCount > 1 ? 's' : ''}`;
  const duration = durationMin ? `${durationMin} min` : null;
  return [className, duration, participants].filter(Boolean).join(' · ');
}

function Report({ activity, report }: { activity: Activity; report: ActivityReport }) {
  return (
    <View style={{ marginTop: 10 }}>
      {/* The API never gives a parent a report that is not shared: only the staff reads this. */}
      {report.visibleToParent ? null : (
        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[500], marginBottom: 6 }}>
          Rapport pas encore partagé avec les parents
        </Text>
      )}
      <Text style={{ fontSize: 13, color: colors.ink[700], lineHeight: 18 }}>{report.summary}</Text>
      {report.photoUrls.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {report.photoUrls.map((url, index) => (
            <Image
              key={url}
              source={{ uri: url }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Photo ${index + 1} de ${activity.name}`}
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
  const [isOpening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setError(null);
    setOpening(true);
    try {
      const isOpen = await openActivityReportPdf(activity.id);
      if (!isOpen) setError("Impossible d'ouvrir le PDF sur cet appareil.");
    } catch (cause) {
      setError(`Le rapport n'a pas pu être ouvert. ${(cause as Error).message}`);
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
        accessibilityLabel={`Voir le rapport PDF de ${activity.name}`}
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
          <ActivityIndicator size="small" color={colors.ambre[600]} />
        ) : (
          <Ionicons name="document-text-outline" size={16} color={colors.ambre[600]} />
        )}
        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ambre[600] }}>
          Voir le rapport (PDF)
        </Text>
      </Pressable>
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 12, color: colors.status.danger500, marginTop: 8 }}
        >
          {error}
        </Text>
      ) : null}
    </>
  );
}
