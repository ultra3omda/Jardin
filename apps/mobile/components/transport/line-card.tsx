import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { CardAction } from '@/components/ui/card-actions';
import { PhoneLink } from '@/components/ui/phone-link';
import type { BusRoute } from '@/lib/api/transport';

interface LineCardProps {
  line: BusRoute;
  onAssign: () => void;
  onRemove: () => void;
}

/** A bus line: when it runs, who drives, and how many pupils ride on it. */
export function LineCard({ line, onAssign, onRemove }: LineCardProps) {
  const { t } = useTranslation();
  const { name, departureTime, returnTime, driverName, driverPhone, assignmentCount, stops } = line;
  const actions = [
    { label: t('transport.assign'), color: colors.teal[700], onPress: onAssign },
    { label: t('common.delete'), color: colors.danger, onPress: onRemove },
  ];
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
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{name}</Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 4 }}>
        {schedule.filter(Boolean).join(' · ')}
      </Text>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>{size.join(' · ')}</Text>
      {driverPhone ? <PhoneLink number={driverPhone} /> : null}
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
        {actions.map((action) => (
          <CardAction
            key={action.label}
            {...action}
            name={t('common.labelled', { label: action.label, value: name })}
          />
        ))}
      </View>
    </View>
  );
}
