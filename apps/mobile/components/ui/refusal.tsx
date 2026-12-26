import { Text } from '@klasso/ui-mobile';

/** Why the school did not do what was asked, in the words of the server. */
export function Refusal({ error }: { error: Error | null }) {
  if (!error) return null;
  return (
    <Text variant="hint" tone="negative" accessibilityRole="alert" style={{ marginTop: 8 }}>
      {error.message}
    </Text>
  );
}
