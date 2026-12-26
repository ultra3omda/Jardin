import { Text, View } from 'react-native';

import { colors, useFace } from '@klasso/ui-mobile';

/** A screen opened by somebody it is not for: says who can do what it is for. */
export function Reserved({ text }: { text: string }) {
  const { fontFamily } = useFace('body', text);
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
      <Text style={{ fontFamily, color: colors.ink[500], textAlign: 'center' }}>
        {text}
      </Text>
    </View>
  );
}
