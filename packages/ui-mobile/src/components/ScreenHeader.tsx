import type { ReactNode } from 'react';
import { View } from 'react-native';
import { ICON_SIZE, Icon } from './Icon';
import { Tap } from './Tap';
import { Text } from './Text';

interface WithWayBack {
  /** Shows the arrow that leads back. */
  onBack: () => void;
  /** What a screen reader calls the arrow, in the language of the person. */
  backLabel: string;
}

interface WithoutWayBack {
  onBack?: undefined;
  backLabel?: undefined;
}

type ScreenHeaderProps = (WithWayBack | WithoutWayBack) & {
  title: string;
  /** One sentence that helps, under the title. */
  help?: string;
  /** The former name of `help`. */
  subtitle?: string;
  /** What can be done on the screen, at the end of the line. */
  actions?: ReactNode;
  /** The former name of `actions`. */
  right?: ReactNode;
};

/** The arrow is drawn at the margin of the page, with the room of a finger around it. */
const ARROW_INSET = -12;

/**
 * The one head of a screen: its title in Fraunces, one sentence of help, the way back and the
 * actions (MASTER.md § 7.3). The title is the only heading of the first level on the screen.
 */
export function ScreenHeader(props: ScreenHeaderProps) {
  const { title, onBack, backLabel } = props;
  const help = props.help ?? props.subtitle;
  const actions = props.actions ?? props.right;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 }}>
      {onBack ? (
        <Tap
          onPress={onBack}
          accessibilityLabel={backLabel}
          style={{ alignItems: 'center', justifyContent: 'center', marginStart: ARROW_INSET }}
        >
          <Icon name="back" size={ICON_SIZE.button} />
        </Tap>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {help ? (
          <Text variant="hint" tone="muted" style={{ marginTop: 4 }}>
            {help}
          </Text>
        ) : null}
      </View>
      {actions ? <View style={{ marginStart: 12 }}>{actions}</View> : null}
    </View>
  );
}
