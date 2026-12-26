// Not in the package.json of this package: see Picker.tsx.
import {
  RADIUS_PX,
  STATUS_SHAPE,
  isFilledStatus,
  statusRoleOf,
  type StatusDomain,
} from '@ecole-saas/shared';
import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { statusColors, type StatusRole } from '../tokens/colors';
import { Icon } from './Icon';
import { Text } from './Text';

interface Shared {
  /** The word of the status, in the language of the person: a colour never speaks alone. */
  label: string;
  /** Filled, for the gravest states, seen before they are read. A domain says it by itself. */
  filled?: boolean;
  /** Said aloud when it changes, e.g. `polite` once somebody has answered. */
  accessibilityLiveRegion?: ViewProps['accessibilityLiveRegion'];
  style?: StyleProp<ViewStyle>;
}

interface ByRole extends Shared {
  /** One of the six meanings. */
  role: StatusRole;
  domain?: undefined;
  value?: undefined;
}

interface ByDomain extends Shared {
  role?: undefined;
  /** A domain of the school and the value the database holds: `attendance`, `LATE`. */
  domain: StatusDomain;
  value: string;
}

export type StatusChipProps = ByRole | ByDomain;

const CHIP_HEIGHT = 24;
const SHAPE_SIZE = 14;

const PILL: ViewStyle = {
  alignSelf: 'flex-start',
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
  minHeight: CHIP_HEIGHT,
  paddingStart: 8,
  paddingEnd: 10,
  paddingVertical: 4,
  borderRadius: RADIUS_PX.pill,
};

/**
 * A status: a shape, a word and a colour, always the three (MASTER.md § 4.2). It replaces the
 * « status → colour » tables of the screens: give it the domain and the value of the database.
 */
export function StatusChip(props: StatusChipProps) {
  const { label, accessibilityLiveRegion, style } = props;
  const role = props.role ?? statusRoleOf(props.domain, props.value);
  const isFilled = props.filled ?? (props.role ? false : isFilledStatus(props.domain, props.value));
  const { bg, fg, solid, onSolid } = statusColors[role];
  const ink = isFilled ? onSolid : fg;
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      accessibilityLiveRegion={accessibilityLiveRegion}
      style={[PILL, { backgroundColor: isFilled ? solid : bg }, style]}
    >
      <Icon name={STATUS_SHAPE[role]} size={SHAPE_SIZE} color={ink} />
      <Text variant="chip" style={{ color: ink }}>
        {label}
      </Text>
    </View>
  );
}
