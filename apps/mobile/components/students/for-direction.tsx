import { Text, View } from 'react-native';

import { colors, fonts } from '@klasso/ui-mobile';

/** A screen of the direction, opened by somebody else: says who can do what it is for. */
export function ForDirection({ text }: { text: string }) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: colors.paper[50],
      }}
    >
      <Text style={{ fontFamily: fonts.body, color: colors.ink[500], textAlign: 'center' }}>
        {text}
      </Text>
    </View>
  );
}
