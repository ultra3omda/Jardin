import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import { EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import {
  EVENT_TYPE_LABELS,
  eventDays,
  isOver,
  useCalendar,
  type CalendarEvent,
  type CalendarEventType,
} from '@/lib/api/calendar';
import { useSchoolTimeZone } from '@/lib/api/school-day';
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
        <ErrorState
          message="Impossible de charger le calendrier."
          onRetry={() => void calendar.refetch()}
        />
      ) : null}
      {calendar.data?.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title="Aucun événement cette année"
          description="Les dates importantes de l'établissement apparaîtront ici."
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
        <Ionicons
          name={isOpen ? 'chevron-down' : 'chevron-forward'}
          size={18}
          color={colors.ink[500]}
        />
        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink[700] }}>
          {events.length === 1 ? '1 événement passé' : `${events.length} événements passés`}
        </Text>
      </Pressable>
      {isOpen ? events.map((event) => <EventCard key={event.id} event={event} />) : null}
    </View>
  );
}

function EventCard({ event }: { event: CalendarEvent }) {
  const color = TYPE_COLORS[event.type];
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        borderLeftWidth: 4,
        borderLeftColor: color,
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
        {EVENT_TYPE_LABELS[event.type]}
      </Text>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginTop: 8 }}
      >
        {event.title}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>{eventDays(event)}</Text>
      {event.notes ? (
        <WrittenText style={{ fontSize: 14, lineHeight: 20, color: colors.ink[700], marginTop: 6 }}>
          {event.notes}
        </WrittenText>
      ) : null}
    </View>
  );
}
