import { Text, View } from 'react-native';

import { readable, tintOf } from '@klasso/ui-mobile';

/** A status in a word, on a light shade of its colour. */
export function StatusChip({ label, color }: { label: string; color: string }) {
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        backgroundColor: tintOf(color),
      }}
    >
      <Text style={{ fontSize: 11, fontWeight: '700', color: readable(color) }}>{label}</Text>
    </View>
  );
}
