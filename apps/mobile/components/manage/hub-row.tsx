import { RADIUS_PX } from '@ecole-saas/shared';
import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

import { Card, Icon, Tap, Text, semantic, type IconName } from '@klasso/ui-mobile';

/** A line of the team is pressed with one hand (MASTER.md § 3). */
const ROW_HEIGHT = 56;
const MARK = 40;

interface HubRowProps {
  icon: IconName;
  title: string;
  /** What a screen reader calls the line, when it says more than the title. */
  accessibilityLabel?: string;
  /** What the line leads to, said to a screen reader only. */
  accessibilityHint?: string;
  /** What waits behind the line: the count of what is not read. */
  trailing?: ReactNode;
  onPress: () => void;
}

/** One line of the hub: a line icon on the sunken paper, a title, and the way in. */
export function HubRow({ icon, title, trailing, onPress, ...said }: HubRowProps) {
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={said.accessibilityLabel ?? title}
      accessibilityHint={said.accessibilityHint}
      style={{
        minHeight: ROW_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        borderRadius: RADIUS_PX.control,
      }}
    >
      <View
        style={{
          width: MARK,
          height: MARK,
          borderRadius: RADIUS_PX.control,
          backgroundColor: semantic.sunken,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} />
      </View>
      <Text style={{ flex: 1 }}>{title}</Text>
      {trailing}
      <Icon name="forward" tone="muted" />
    </Tap>
  );
}

/** The lines of one domain, in one card, a hairline between two of them. */
export function HubRows({ children }: { children: ReactNode[] }) {
  return (
    <Card style={{ paddingVertical: 0 }}>
      {children.map((row, index) => (
        <Fragment key={index}>
          {index > 0 ? <View style={{ height: 1, backgroundColor: semantic.hairline }} /> : null}
          {row}
        </Fragment>
      ))}
    </Card>
  );
}
