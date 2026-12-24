import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import { EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { Chevron } from '@/components/ui/chevron';
import { WrittenText } from '@/components/ui/written-text';
import {
  isOver,
  useCalendar,
  type CalendarEvent,
  type CalendarEventType,
} from '@/lib/api/calendar';
import { formatDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** The word says what it is; the colour only helps to find it. */
const TYPE_COLORS: Record<CalendarEventType, string> = {
  VACATION: '#02a896',
  HOLIDAY: '#ff4318',
  EVENT: '#f08d00',
  EXAM: '#671bf0',
  MEETING: '#3b82f6',
};
/** Added to a colour: the same one, almost transparent. */
const TINT = '18';

/** The school year in progress, for those who only read it. */
export default function ParentCalendarScreen() {
  const { t } = useTranslation();
  const calendar = useCalendar();
  const refreshControl = useRefreshControl(calendar.refetch);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      {calendar.isPending ? <Skeleton height={96} radius={radius.lg} /> : null}
      {calendar.isLoadingError ? (
        <ErrorState message={t('calendar.notLoaded')} onRetry={() => void calendar.refetch()} />
      ) : null}
      {calendar.data?.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title={t('calendar.none')}
          description={t('calendar.noneForReaders')}
        />
      ) : null}
      {calendar.data?.length ? <Events events={calendar.data} /> : null}
    </ScrollView>
  );
}

function Events({ events }: { events: CalendarEvent[] }) {
  const today = isoDateIn(useSchoolTimeZone());
  const past = events.filter((event) => isOver(event, today));
  const toCome = events.filter((event) => !isOver(event, today));
  return (
    <View>
      {toCome.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
      {past.length > 0 ? <PastEvents events={past} startsOpen={toCome.length === 0} /> : null}
    </View>
  );
}

function PastEvents({ events, startsOpen }: { events: CalendarEvent[]; startsOpen: boolean }) {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(startsOpen);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        // `aria-expanded` rather than `accessibilityState`, which the web build ignores.
        aria-expanded={isOpen}
        onPress={() => setOpen(!isOpen)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
      >
        {isOpen ? (
          <Ionicons name="chevron-down" size={18} color={colors.ink[500]} />
        ) : (
          <Chevron towards="next" size={18} />
        )}
        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink[700] }}>
          {t('calendar.past', { count: events.length })}
        </Text>
      </Pressable>
      {isOpen ? events.map((event) => <EventCard key={event.id} event={event} />) : null}
    </View>
  );
}

function EventCard({ event }: { event: CalendarEvent }) {
  const { t } = useTranslation();
  const color = TYPE_COLORS[event.type];
  const [start, end] = [event.startDate, event.endDate].map((day) =>
    formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' }),
  );
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        borderStartWidth: 4,
        borderStartColor: color,
        padding: 14,
        marginBottom: 12,
      }}
    >
      <Text
        style={{
          alignSelf: 'flex-start',
          paddingHorizontal: 8,
          paddingVertical: 3,
          borderRadius: radius.sm,
          overflow: 'hidden',
          fontSize: 12,
          fontWeight: '600',
          color: colors.ink[900],
          backgroundColor: color + TINT,
        }}
      >
        {t(`calendar.types.${event.type}`)}
      </Text>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginTop: 8 }}
      >
        {event.title}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>
        {start === end ? start : t('calendar.fromTo', { start, end })}
      </Text>
      {event.notes ? (
        <WrittenText style={{ fontSize: 14, lineHeight: 20, color: colors.ink[700], marginTop: 6 }}>
          {event.notes}
        </WrittenText>
      ) : null}
    </View>
  );
}
