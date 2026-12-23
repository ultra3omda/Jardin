import { Text } from 'react-native';

import { colors, fonts } from '@klasso/ui-mobile';

/** Why the school did not do what was asked, in the words of the server. */
export function Refusal({ error }: { error: Error | null }) {
  if (!error) return null;
  return (
    <Text
      accessibilityRole="alert"
      style={{ marginTop: 8, fontSize: 13, fontFamily: fonts.body, color: colors.status.danger500 }}
    >
      {error.message}
    </Text>
  );
}
