import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@klasso/ui-mobile';

interface ChoicesNotLoadedProps {
  message: string;
  onRetry: () => void;
}

/** Takes the place of a list of choices in a form: without it the list would only look empty. */
export function ChoicesNotLoaded({ message, onRetry }: ChoicesNotLoadedProps) {
  const { t } = useTranslation();
  return (
    <View style={{ marginBottom: 16, gap: 8 }}>
      <Text variant="hint" tone="negative" accessibilityRole="alert">
        {message}
      </Text>
      <Button label={t('common.retry')} variant="secondary" onPress={onRetry} />
    </View>
  );
}
