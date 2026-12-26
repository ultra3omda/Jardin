import { Text } from 'react-native';

import { colors, useFace } from '@klasso/ui-mobile';

/** Why the school did not do what was asked, in the words of the server. */
export function Refusal({ error }: { error: Error | null }) {
  const { fontFamily } = useFace('hint', error?.message ?? '');
  if (!error) return null;
  return (
    <Text
      accessibilityRole="alert"
      style={{ marginTop: 8, fontSize: 13, fontFamily, color: colors.danger }}
    >
      {error.message}
    </Text>
  );
}
