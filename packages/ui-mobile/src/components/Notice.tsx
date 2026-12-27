// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX, STATUS_SHAPE } from '@ecole-saas/shared';
import type { ReactNode } from 'react';
import { View, type ViewProps, type ViewStyle } from 'react-native';
import { statusColors } from '../tokens/colors';
import { Icon, type IconName } from './Icon';
import { Tap } from './Tap';
import { Text } from './Text';

export type NoticeRole = 'info' | 'positive' | 'caution' | 'negative' | 'neutral';

export interface NoticeProps extends Omit<ViewProps, 'role' | 'children'> {
  /** What it is about: something to know (`info`, by default), done, to watch, to act on. */
  role?: NoticeRole;
  /** A few words in bold, before the sentence. */
  title?: string;
  /** The sentence; or several texts and links, each drawn by its caller. */
  children?: ReactNode;
  /** What the notice leads to, on a line of its own: a finger needs the room. */
  actionLabel?: string;
  onAction?: () => void;
}

/** The shape of each meaning; a notice without one is still something to know. */
const SHAPE_OF: Record<NoticeRole, IconName> = { ...STATUS_SHAPE, neutral: 'info' };

const BOX: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'flex-start',
  gap: 12,
  paddingVertical: 12,
  paddingHorizontal: 16,
  borderRadius: RADIUS_PX.control,
};

/**
 * What the person has to know before going on, on the soft colour of its meaning. A demo school
 * is an `info`: nothing went wrong (MASTER.md § 7.3). Give it `accessibilityRole="alert"` when it
 * has to be read out as soon as it appears.
 */
export function Notice({
  role = 'info',
  title,
  children,
  actionLabel,
  onAction,
  style,
  ...rest
}: NoticeProps) {
  const { bg, fg } = statusColors[role];
  const ink = { color: fg };
  return (
    <View {...rest} style={[BOX, { backgroundColor: bg }, style]}>
      <Icon name={SHAPE_OF[role]} color={fg} />
      <View style={{ flex: 1 }}>
        {title ? (
          <Text variant="hintStrong" style={ink}>
            {title}
          </Text>
        ) : null}
        {typeof children === 'string' ? (
          <Text variant="hint" style={ink}>
            {children}
          </Text>
        ) : (
          children
        )}
        {actionLabel && onAction ? (
          <Tap
            onPress={onAction}
            tint="none"
            style={{ alignSelf: 'flex-start', justifyContent: 'center' }}
          >
            <Text variant="hint" style={[ink, { textDecorationLine: 'underline' }]}>
              {actionLabel}
            </Text>
          </Tap>
        ) : null}
      </View>
    </View>
  );
}
