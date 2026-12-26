import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Image, Text, View, type ImageSourcePropType } from 'react-native';
import { colors } from '../tokens/colors';
import { fonts } from '../tokens/fonts';

/** Side of the picture of an empty screen, in points. */
const PICTURE_SIDE = 168;

interface EmptyStateProps {
  icon?: ComponentProps<typeof Ionicons>['name'];
  /**
   * The picture drawn for this screen. It takes the place of the icon, and says nothing the
   * title does not: a screen reader skips it.
   */
  picture?: ImageSourcePropType;
  title: string;
  description?: string;
}

/** Friendly empty state: a picture or a soft circular icon, title and helper text. */
export function EmptyState({
  icon = 'sparkles-outline',
  picture,
  title,
  description,
}: EmptyStateProps) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 }}>
      {picture ? (
        <Image
          source={picture}
          resizeMode="contain"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{ width: PICTURE_SIDE, height: PICTURE_SIDE, marginBottom: 12 }}
        />
      ) : (
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: colors.ambre[50],
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}
        >
          <Ionicons name={icon} size={32} color={colors.ambre[500]} />
        </View>
      )}
      <Text style={{ color: colors.ink[900], fontSize: 18, fontFamily: fonts.display, textAlign: 'center' }}>
        {title}
      </Text>
      {description ? (
        <Text
          style={{
            color: colors.ink[500],
            fontSize: 13,
            textAlign: 'center',
            marginTop: 6,
            lineHeight: 19,
            fontFamily: fonts.body,
          }}
        >
          {description}
        </Text>
      ) : null}
    </View>
  );
}
