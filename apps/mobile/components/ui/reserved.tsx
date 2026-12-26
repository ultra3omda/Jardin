import { View } from 'react-native';

import { Text, semantic } from '@klasso/ui-mobile';

/** A screen opened by somebody it is not for: says who can do what it is for. */
export function Reserved({ text }: { text: string }) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: semantic.page,
      }}
    >
      <Text tone="muted" style={{ textAlign: 'center' }}>
        {text}
      </Text>
    </View>
  );
}
