import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import { EntryCard } from '@/components/ui/entry-card';
import type { Ride } from '@/lib/api/family-transport';

/** The seat of a child on a line, as a parent reads it: the driver's number is for the school. */
export function RideCard({ ride }: { ride: Ride }) {
  const { t } = useTranslation();
  const { seat, line } = ride;
  return (
    <EntryCard>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <Text
          accessibilityRole="header"
          style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}
        >
          {seat.routeName}
        </Text>
        {line?.status === 'INACTIVE' ? (
          <StatusChip label={t('transport.family.inactive')} color={colors.danger} />
        ) : null}
        <StatusChip
          label={t(`transport.family.journeys.${seat.direction}`)}
          color={colors.teal[700]}
        />
      </View>
      <View style={{ gap: 6 }}>
        <Journey {...ride} />
        {line?.driverName ? <Fact label={t('transport.driver')} value={line.driverName} /> : null}
        {line?.vehiclePlate ? (
          <Fact label={t('transport.family.plate')} value={line.vehiclePlate} />
        ) : null}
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
        <Hour label={t('transport.family.departure')} time={line.departureTime} />
      ) : null}
      <Fact
        label={t('transport.family.stop')}
        value={seat.stopName ?? t('transport.family.withoutStop')}
      />
      {stop && isTakenThere ? (
        <Hour label={t('transport.family.stopTime')} time={stop.pickupTime} />
      ) : null}
      {line && isTakenBack ? (
        <Hour label={t('transport.family.return')} time={line.returnTime} />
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
      <Text
        style={{
          width: LABEL_WIDTH,
          flexShrink: 0,
          fontSize: 12,
          fontWeight: '600',
          color: colors.ink[500],
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          flexShrink: 1,
          fontSize: 13,
          color: colors.ink[700],
          writingDirection: isLeftToRight ? 'ltr' : undefined,
        }}
      >
        {value}
      </Text>
    </View>
  );
}
