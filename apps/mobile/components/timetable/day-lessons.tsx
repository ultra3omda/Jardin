import { RADIUS_PX } from '@ecole-saas/shared';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text, useTheme, type ScheduleSlot, type SubjectTint } from '@klasso/ui-mobile';
import { listOf } from '@/lib/i18n/punctuation';
import { hourText } from '@/lib/timetable/hours';

/** A lesson of the week, as the grid of the week reads it too. */
export type Lesson = ScheduleSlot;

interface DayLessonsProps {
  /** The lessons of one day, the first one first. */
  lessons: readonly Lesson[];
  tints: Map<string, SubjectTint>;
  /** What the clock of the school shows (`HH:mm`), when the day shown is today. */
  now: string | null;
}

const HOURS_WIDTH = 64;
const EDGE = 3;
const ROW_HEIGHT = 64;

/** The day of a class or of a teacher, from top to bottom: nothing to scroll sideways. */
export function DayLessons({ lessons, tints, now }: DayLessonsProps) {
  const { t } = useTranslation();
  if (lessons.length === 0) {
    return (
      <Text tone="muted" style={{ paddingVertical: 16 }}>
        {t('schedule.noLessonThatDay')}
      </Text>
    );
  }
  // The line of the hour stands above the first lesson that is not over.
  const next = now ? lessons.findIndex(({ periodEnd }) => periodEnd > now) : -1;
  return (
    <View style={{ gap: 8 }}>
      {lessons.map((lesson, index) => (
        <Fragment key={lesson.id}>
          {now && index === next ? <NowLine now={now} /> : null}
          <LessonRow lesson={lesson} tint={tints.get(lesson.subject)} />
        </Fragment>
      ))}
      {now && next === -1 ? <NowLine now={now} /> : null}
    </View>
  );
}

/** Where the day is: a line in the colour that acts, with the hour. */
function NowLine({ now }: { now: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text variant="hintStrong" tone="action">
        {t('common.labelled', { label: t('schedule.now'), value: hourText(now) })}
      </Text>
      <View style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: theme.primary }} />
    </View>
  );
}

function LessonRow({ lesson, tint }: { lesson: Lesson; tint: SubjectTint | undefined }) {
  const { t } = useTranslation();
  const { subject, periodStart, periodEnd, className, teacherName, room } = lesson;
  const [start, end] = [periodStart, periodEnd].map(hourText);
  const details = [className, teacherName, room].filter((detail): detail is string =>
    Boolean(detail),
  );
  const ink = tint ? { color: tint.ink } : null;
  return (
    <View
      accessible
      accessibilityLabel={listOf([t('schedule.fromTo', { start, end }), subject, ...details])}
      style={{ flexDirection: 'row', gap: 8, minHeight: ROW_HEIGHT }}
    >
      <View style={{ width: HOURS_WIDTH, paddingVertical: 10 }}>
        <Text variant="hintStrong">{start}</Text>
        <Text variant="hint" tone="muted">
          {end}
        </Text>
      </View>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderRadius: RADIUS_PX.control,
          borderStartWidth: EDGE,
          borderStartColor: tint?.edge,
          backgroundColor: tint?.bg,
        }}
      >
        <Text variant="cardTitle" style={ink}>
          {subject}
        </Text>
        {details.length > 0 ? (
          <Text variant="hint" style={ink}>
            {details.join(' · ')}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
