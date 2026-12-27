import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { StatusChip, Text } from '@klasso/ui-mobile';
import { EntryCard } from '@/components/ui/entry-card';
import { Tag } from '@/components/ui/tag';
import type { Ride } from '@/lib/api/family-transport';
import { Station, THREAD_ROOM, Thread } from './thread';

/** The seat of a child on a line, as a parent reads it: the driver's number is for the school. */
export function RideCard({ ride }: { ride: Ride }) {
  const { t } = useTranslation();
  const { seat, line } = ride;
  return (
    <EntryCard>
      <View style={{ gap: 8, marginBottom: 12 }}>
        <Text variant="cardTitle" accessibilityRole="header">
          {seat.routeName}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {line?.status === 'INACTIVE' ? (
            <StatusChip domain="route" value={line.status} label={t('transport.family.inactive')} />
          ) : null}
          {/* The way taken is a category, not a state: a word on the sunken paper. */}
          <Tag icon="bus" label={t(`transport.family.journeys.${seat.direction}`)} />
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Thread>
          <Journey {...ride} />
        </Thread>
        {/* Off the thread, but in line with what it says: the values stand one under the other. */}
        <View style={{ gap: 8, paddingStart: THREAD_ROOM }}>
          {line?.driverName ? <Fact label={t('transport.driver')} value={line.driverName} /> : null}
          {line?.vehiclePlate ? (
            <Fact label={t('transport.family.plate')} value={line.vehiclePlate} />
          ) : null}
        </View>
      </View>
    </EntryCard>
  );
}

/**
 * The way of the day, from the departure to the return. The hours of a way that the child does not
 * take are left out, or somebody would wait for them; unless the line has no other.
 */
function Journey({ seat, line }: Ride) {
  const { t } = useTranslation();
  const stop = line?.stops.find(({ id }) => id === seat.stopId);
  const isTakenThere = seat.direction !== 'EVENING' || !line?.returnTime;
  const isTakenBack = seat.direction !== 'MORNING';
  return (
    <>
      {line && isTakenThere ? (
        <Station>
          <Hour label={t('transport.family.departure')} time={line.departureTime} />
        </Station>
      ) : null}
      <Station>
        <View style={{ gap: 4 }}>
          <Fact
            label={t('transport.family.stop')}
            value={seat.stopName ?? t('transport.family.withoutStop')}
          />
          {stop && isTakenThere ? (
            <Hour label={t('transport.family.stopTime')} time={stop.pickupTime} />
          ) : null}
        </View>
      </Station>
      {line && isTakenBack ? (
        <Station>
          <Hour label={t('transport.family.return')} time={line.returnTime} />
        </Station>
      ) : null}
    </>
  );
}

function Hour({ label, time }: { label: string; time: string | null | undefined }) {
  const { t } = useTranslation();
  if (!time) return <Fact label={label} value={t('transport.family.timeNotGiven')} />;
  return <Fact label={label} value={time} isLeftToRight />;
}

/** Room for the longest label, in larger letters too: the values stand one under the other. */
const LABEL_WIDTH = 120;

interface FactProps {
  label: string;
  value: string;
  /** Whatever the language, as an hour is. A name or a number plate follows its own letters. */
  isLeftToRight?: boolean;
}

/** Read in one go by a screen reader. */
function Fact({ label, value, isLeftToRight }: FactProps) {
  return (
    <View accessible style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
      <Text variant="hint" tone="muted" style={{ width: LABEL_WIDTH, flexShrink: 0 }}>
        {label}
      </Text>
      <Text
        variant="hint"
        style={{ flexShrink: 1, writingDirection: isLeftToRight ? 'ltr' : undefined }}
      >
        {value}
      </Text>
    </View>
  );
}
