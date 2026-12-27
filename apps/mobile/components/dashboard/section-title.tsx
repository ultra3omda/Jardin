import { Text } from '@klasso/ui-mobile';

/** Names a part of the first screen: laid on the paper, a whole section away from what precedes. */
export function SectionTitle({ children }: { children: string }) {
  return (
    <Text variant="section" accessibilityRole="header" style={{ marginTop: 32, marginBottom: 12 }}>
      {children}
    </Text>
  );
}
