import { Text } from '@klasso/ui-mobile';

/** Names a part of a screen. The face of the titles is kept for the title of the page. */
export function SectionTitle({ children }: { children: string }) {
  return (
    <Text variant="section" accessibilityRole="header" style={{ marginBottom: 12 }}>
      {children}
    </Text>
  );
}
