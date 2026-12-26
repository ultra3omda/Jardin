import { View } from 'react-native';
import { statusColors } from '../tokens/colors';
import { useUiTexts } from '../texts';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

interface ErrorStateProps {
  message?: string;
  retryLabel?: string;
  /** When provided, renders a retry button. */
  onRetry?: () => void;
}

const MEDALLION = 72;

/**
 * Error state with an optional retry action — the mobile counterpart of the web
 * `ErrorRetry`. Announced as an alert to assistive tech.
 */
export function ErrorState({ message, retryLabel, onRetry }: ErrorStateProps) {
  const texts = useUiTexts();
  return (
    <View
      accessibilityRole="alert"
      style={{ alignItems: 'center', gap: 12, paddingVertical: 24, paddingHorizontal: 16 }}
    >
      <View
        style={{
          width: MEDALLION,
          height: MEDALLION,
          borderRadius: MEDALLION / 2,
          backgroundColor: statusColors.negative.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="alert" size={32} tone="negative" />
      </View>
      <Text variant="cardTitle" style={{ textAlign: 'center' }}>
        {message ?? texts.somethingWentWrong}
      </Text>
      {onRetry ? (
        <View style={{ marginTop: 4, alignSelf: 'stretch' }}>
          <Button label={retryLabel ?? texts.retry} variant="secondary" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}
