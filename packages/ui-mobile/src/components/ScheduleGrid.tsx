// Not in the package.json of this package: see Picker.tsx.
import { CATEGORY_TINTS, RADIUS_PX } from '@ecole-saas/shared';
import { ScrollView, View, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { semantic } from '../tokens/colors';
import { useUiTexts } from '../texts';
import { Text } from './Text';

export interface ScheduleSlot {
  id: string;
  dayOfWeek: number;
  periodStart: string;
  periodEnd: string;
  subject: string;
  room?: string | null;
  /** Shown under the subject in a teacher (cross-class) view. */
  className?: string | null;
  /** Who gives the lesson, for a family that reads the week of a class. */
  teacherName?: string | null;
}

interface ScheduleGridProps {
  slots: ScheduleSlot[];
  /** Secondary line under the subject: the class name (teacher view) or the room. */
  secondary?: 'class' | 'room';
  /** The day of the week it is at the school, from 1 (Monday) to 7: its column is pointed out. */
  today?: number;
  /** How an hour is written in the language of the person: « 8 h 30 ». */
  formatHour?: (clock: string) => string;
}

const BASE_DAYS = [1, 2, 3, 4, 5];

export type SubjectTint = (typeof CATEGORY_TINTS)[number];

const inTheOrderOfTheWeek = (one: ScheduleSlot, other: ScheduleSlot) =>
  one.dayOfWeek - other.dayOfWeek || one.periodStart.localeCompare(other.periodStart);

/**
 * The pale tint of each subject of a week: the eight of the design system, given in the order
 * the subjects come in the week, then again from the first. A tint tells two subjects apart and
 * means nothing: it never depends on what a subject is called.
 */
export function subjectTints(slots: readonly ScheduleSlot[]): Map<string, SubjectTint> {
  const subjects = [...new Set([...slots].sort(inTheOrderOfTheWeek).map(({ subject }) => subject))];
  return new Map(
    subjects.map((subject, rank) => [subject, CATEGORY_TINTS[rank % CATEGORY_TINTS.length]!]),
  );
}

/** Room for « 14 h 30 » on one line. */
const TIME_COL = 84;
const DAY_COL = 136;
const ROW_MIN_H = 56;
/** The edge of a lesson, on the side the line starts from. */
const EDGE = 3;

const COLUMN: ViewStyle = {
  width: DAY_COL,
  borderStartWidth: 1,
  borderStartColor: semantic.hairline,
};

/**
 * Read-only timetable grid: rows are distinct start times, columns are the
 * week days that carry at least one slot (Mon–Fri minimum). Same layout as the
 * web `/schedule` grid so parents and teachers see one consistent format.
 */
export function ScheduleGrid({ slots, secondary = 'room', today, formatHour }: ScheduleGridProps) {
  const times = [...new Set(slots.map((s) => s.periodStart))].sort();
  const extraDays = [...new Set(slots.map((s) => s.dayOfWeek))]
    .filter((d) => d > 5)
    .sort((a, b) => a - b);
  const days = [...BASE_DAYS, ...extraDays];
  const tints = subjectTints(slots);

  const slotAt = (dow: number, time: string): ScheduleSlot | undefined =>
    slots.find((s) => s.dayOfWeek === dow && s.periodStart === time);

  if (times.length === 0) return null;

  return (
    // `tabIndex`: in a browser, nothing in the grid would let the keyboard scroll it.
    <ScrollView horizontal showsHorizontalScrollIndicator={false} tabIndex={0}>
      <View
        style={{
          borderWidth: 1,
          borderColor: semantic.hairline,
          borderRadius: RADIUS_PX.container,
          backgroundColor: semantic.card,
          overflow: 'hidden',
        }}
      >
        <DaysHead days={days} today={today} />
        {times.map((time) => (
          <View
            key={time}
            style={{
              flexDirection: 'row',
              borderTopWidth: 1,
              borderTopColor: semantic.hairline,
              minHeight: ROW_MIN_H,
            }}
          >
            <View style={{ width: TIME_COL, padding: 8, justifyContent: 'center' }}>
              <Text variant="hint" tone="muted">
                {formatHour ? formatHour(time) : time}
              </Text>
            </View>
            {days.map((d) => (
              <View key={d} style={[COLUMN, { padding: 4, justifyContent: 'center' }]}>
                <Lesson slot={slotAt(d, time)} tints={tints} secondary={secondary} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** The days above their columns. Today is filled with the colour that acts: found before read. */
function DaysHead({ days, today }: { days: number[]; today: number | undefined }) {
  const { hour, shortDays } = useUiTexts();
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: semantic.sunken }}>
      <View style={{ width: TIME_COL, padding: 8, justifyContent: 'center' }}>
        <Text variant="hintStrong" tone="muted">
          {hour}
        </Text>
      </View>
      {days.map((d) => {
        const isToday = d === today;
        return (
          <View
            key={d}
            style={[
              COLUMN,
              { padding: 8, alignItems: 'center' },
              isToday ? { backgroundColor: theme.primary } : null,
            ]}
          >
            <Text variant="hintStrong" tone={isToday ? 'onAction' : 'default'}>
              {shortDays[d - 1] ?? '—'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

interface LessonProps {
  slot: ScheduleSlot | undefined;
  tints: Map<string, SubjectTint>;
  secondary: 'class' | 'room';
}

/** One lesson: its subject in bold, then where and with whom. The hour is in the margin. */
function Lesson({ slot, tints, secondary }: LessonProps) {
  const tint = slot ? tints.get(slot.subject) : undefined;
  if (!slot || !tint) {
    return (
      <Text variant="hint" tone="muted" style={{ textAlign: 'center' }}>
        —
      </Text>
    );
  }
  const ink = { color: tint.ink };
  const details = [
    secondary === 'class' ? slot.className : null,
    slot.teacherName,
    slot.room,
  ].filter((detail): detail is string => Boolean(detail));
  return (
    <View
      style={{
        backgroundColor: tint.bg,
        borderStartWidth: EDGE,
        borderStartColor: tint.edge,
        borderRadius: RADIUS_PX.mark,
        paddingVertical: 6,
        paddingHorizontal: 8,
      }}
    >
      <Text variant="hintStrong" style={ink}>
        {slot.subject}
      </Text>
      {details.map((detail) => (
        <Text key={detail} variant="hint" style={ink}>
          {detail}
        </Text>
      ))}
    </View>
  );
}
