import { Text, View } from 'react-native';

import { Button, colors } from '@klasso/ui-mobile';

interface ChoicesNotLoadedProps {
  message: string;
  onRetry: () => void;
}

/** Takes the place of a list of choices in a form: without it the list would only look empty. */
export function ChoicesNotLoaded({ message, onRetry }: ChoicesNotLoadedProps) {
  return (
    <View style={{ marginBottom: 14, gap: 8 }}>
      <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.status.danger500 }}>
        {message}
      </Text>
      <Button label="Réessayer" variant="secondary" onPress={onRetry} />
    </View>
  );
}
