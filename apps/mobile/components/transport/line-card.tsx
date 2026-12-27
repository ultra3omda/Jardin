import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, StatusChip, Text } from '@klasso/ui-mobile';
import { CARD_ACTIONS_ROW, CardAction } from '@/components/ui/card-actions';
import { PhoneLink } from '@/components/ui/phone-link';
import type { BusRoute, BusStop } from '@/lib/api/transport';
import { Station, Thread } from './thread';

interface LineCardProps {
  line: BusRoute;
  onAssign: () => void;
  onRemove: () => void;
}

/** A bus line: when it runs, who drives, where it stops and how many pupils ride on it. */
export function LineCard({ line, onAssign, onRemove }: LineCardProps) {
  const { t } = useTranslation();
  const { name, departureTime, returnTime, driverName, driverPhone, assignmentCount, stops } = line;
  const actions = [
    { label: t('transport.assign'), tone: 'action', onPress: onAssign },
    { label: t('common.delete'), tone: 'negative', onPress: onRemove },
  ] as const;
  const schedule = [
    t('transport.leavesAt', { time: departureTime }),
    returnTime && t('transport.comesBackAt', { time: returnTime }),
    driverName,
  ];
  const size = [
    t('students.count', { count: assignmentCount }),
    t('transport.stopCount', { count: stops.length }),
  ];
  return (
    <Card style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Text variant="cardTitle" style={{ flex: 1 }}>
          {name}
        </Text>
        {line.status === 'INACTIVE' ? (
          <StatusChip domain="route" value={line.status} label={t('transport.family.inactive')} />
        ) : null}
      </View>
      <Text variant="hint" tone="muted" style={{ marginTop: 4 }}>
        {schedule.filter(Boolean).join(' · ')}
      </Text>
      <Text variant="hint" tone="muted">
        {size.join(' · ')}
      </Text>
      {stops.length > 0 ? <Stops stops={stops} /> : null}
      {driverPhone ? <PhoneLink number={driverPhone} /> : null}
      <View style={CARD_ACTIONS_ROW}>
        {actions.map((action) => (
          <CardAction
            key={action.label}
            {...action}
            name={t('common.labelled', { label: action.label, value: name })}
          />
        ))}
      </View>
    </Card>
  );
}

/** The stops of the line in the order the bus makes them, each with the hour it passes. */
function Stops({ stops }: { stops: BusStop[] }) {
  const inOrder = [...stops].sort((a, b) => a.order - b.order);
  return (
    <View style={{ marginTop: 12, marginBottom: 4 }}>
      <Thread>
        {inOrder.map(({ id, name, pickupTime }) => (
          <Station key={id}>
            <View accessible style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Text variant="hint" style={{ flex: 1 }}>
                {name}
              </Text>
              {pickupTime ? (
                // Written from left to right in Arabic too, as an hour is.
                <Text variant="hint" tone="muted" style={{ writingDirection: 'ltr' }}>
                  {pickupTime}
                </Text>
              ) : null}
            </View>
          </Station>
        ))}
      </Thread>
    </View>
  );
}
