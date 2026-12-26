import { RADIUS_PX, isoDateIn } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type ViewStyle } from 'react-native';

import {
  EmptyState,
  ErrorState,
  Icon,
  Skeleton,
  Tap,
  Text,
  semantic,
  type IconName,
} from '@klasso/ui-mobile';
import { Coming } from '@/components/ui/coming';
import { WrittenText } from '@/components/ui/written-text';
import {
  isOver,
  useCalendar,
  type CalendarEvent,
  type CalendarEventType,
} from '@/lib/api/calendar';
import { formatDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { asTitle } from '@/lib/i18n/punctuation';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** A kind of event is a category, not a status: an icon and a word, never a colour of its own. */
const ICONS: Record<CalendarEventType, IconName> = {
  VACATION: 'sun',
  HOLIDAY: 'star',
  EVENT: 'sparkles',
  EXAM: 'edit',
  MEETING: 'users',
};
/** The days without school stand back from the others, on the sunken paper. */
const NO_SCHOOL: readonly CalendarEventType[] = ['VACATION', 'HOLIDAY'];

const PLACEHOLDERS = [0, 1, 2];
/** The kind, the title and the dates of an event. */
const EVENT_HEIGHT = 104;

/** The school year in progress, for those who only read it. */
export default function ParentCalendarScreen() {
  const { t } = useTranslation();
  const calendar = useCalendar();
  const refreshControl = useRefreshControl(calendar.refetch);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      {calendar.isPending ? (
        <Coming label={t('common.loading')} gap={12}>
          {PLACEHOLDERS.map((placeholder) => (
            <Skeleton key={placeholder} height={EVENT_HEIGHT} shape="block" />
          ))}
        </Coming>
      ) : null}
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
      <ByMonth events={toCome} />
      {past.length > 0 ? <PastEvents events={past} startsOpen={toCome.length === 0} /> : null}
    </View>
  );
}

const monthOf = ({ startDate }: CalendarEvent) => startDate.slice(0, 'YYYY-MM'.length);

/** The year as a list: the month above the first event that starts in it. */
function ByMonth({ events }: { events: CalendarEvent[] }) {
  return events.map((event, index) => {
    const before = events[index - 1];
    const opensMonth = !before || monthOf(before) !== monthOf(event);
    return (
      <View key={event.id}>
        {opensMonth ? (
          <Text
            variant="hintStrong"
            tone="muted"
            accessibilityRole="header"
            style={{ marginTop: index === 0 ? 0 : 12, marginBottom: 8 }}
          >
            {asTitle(formatDay(event.startDate, { month: 'long', year: 'numeric' }))}
          </Text>
        ) : null}
        <EventRow event={event} />
      </View>
    );
  });
}

function PastEvents({ events, startsOpen }: { events: CalendarEvent[]; startsOpen: boolean }) {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(startsOpen);
  return (
    <View style={{ marginTop: 12 }}>
      <Tap
        // `aria-expanded` rather than `accessibilityState`, which the web build ignores.
        aria-expanded={isOpen}
        onPress={() => setOpen(!isOpen)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          borderRadius: RADIUS_PX.control,
        }}
      >
        <Icon name={isOpen ? 'chevron-down' : 'forward'} tone="muted" />
        <Text variant="hintStrong">{t('calendar.past', { count: events.length })}</Text>
      </Tap>
      {isOpen ? <ByMonth events={events} /> : null}
    </View>
  );
}

const ROW: ViewStyle = {
  gap: 4,
  padding: 16,
  marginBottom: 12,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.container,
};

function EventRow({ event }: { event: CalendarEvent }) {
  const { t } = useTranslation();
  const [start, end] = [event.startDate, event.endDate].map((day) =>
    formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' }),
  );
  const isNoSchool = NO_SCHOOL.includes(event.type);
  return (
    <View style={[ROW, { backgroundColor: isNoSchool ? semantic.sunken : semantic.card }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={ICONS[event.type]} size={16} tone="muted" />
        <Text variant="hint" tone="muted">
          {t(`calendar.types.${event.type}`)}
        </Text>
      </View>
      <Text variant="cardTitle" accessibilityRole="header">
        {event.title}
      </Text>
      <Text variant="hint">{start === end ? start : t('calendar.fromTo', { start, end })}</Text>
      {event.notes ? (
        <WrittenText variant="hint" tone="muted">
          {event.notes}
        </WrittenText>
      ) : null}
    </View>
  );
}
