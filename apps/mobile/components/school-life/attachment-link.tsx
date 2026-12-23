import { Linking, Pressable, Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { isWebAddress } from './web-address';

/** Opens the file that goes with a homework, when there is one that can be opened. */
export function AttachmentLink({ address }: { address: string | null | undefined }) {
  if (!address || !isWebAddress(address)) return null;
  return (
    <Pressable
      onPress={() => void Linking.openURL(address)}
      accessibilityRole="link"
      accessibilityLabel="Ouvrir la pièce jointe"
      style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}
    >
      <Text style={{ fontSize: 13, color: colors.ambre[600], fontWeight: '600' }}>
        📎 Ouvrir la pièce jointe
      </Text>
    </Pressable>
  );
}
