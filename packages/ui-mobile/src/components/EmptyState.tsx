import { Image, View, type ImageSourcePropType } from 'react-native';
import { semantic } from '../tokens/colors';
import { Button } from './Button';
import { LegacyIcon } from './Icon';
import type { Glyph } from './icon-glyphs';
import { Text } from './Text';

/** Side of the picture of an empty screen, in points. */
const PICTURE_SIDE = 168;
const MEDALLION = 72;
const SENTENCE_WIDTH = 352;

interface EmptyStateProps {
  /** The drawing shown without a picture. Still a name of the icon font, until screens give a picture. */
  icon?: Glyph;
  /**
   * The picture drawn for this screen. It takes the place of the icon, and says nothing the
   * title does not: a screen reader skips it.
   */
  picture?: ImageSourcePropType;
  title: string;
  description?: string;
  /** The button that fills the state: it says what it does. */
  actionLabel?: string;
  onAction?: () => void;
}

/** Nothing to show yet: a title, a sentence and, when there is one, the button that fills it. */
export function EmptyState({
  icon = 'sparkles-outline',
  picture,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24, paddingHorizontal: 16 }}>
      {picture ? (
        <Image
          source={picture}
          resizeMode="contain"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{ width: PICTURE_SIDE, height: PICTURE_SIDE }}
        />
      ) : (
        <View
          style={{
            width: MEDALLION,
            height: MEDALLION,
            borderRadius: MEDALLION / 2,
            backgroundColor: semantic.sunken,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <LegacyIcon glyph={icon} size={32} tone="muted" />
        </View>
      )}
      <Text variant="cardTitle" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      {description ? (
        <Text tone="muted" style={{ textAlign: 'center', maxWidth: SENTENCE_WIDTH }}>
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: 4 }}>
          <Button label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}
