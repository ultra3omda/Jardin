import { Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';

/**
 * Why a file was not sent, under the button that sends it. That button is often the last one of
 * the form, and the bar below hides what comes after it: the form scrolls until this is read.
 */
export function FileRefused({ reason }: { reason: string | null }) {
  if (!reason) return null;
  return (
    <Text
      ref={bringIntoView}
      accessibilityRole="alert"
      style={{ fontSize: 13, color: colors.danger, marginTop: 6 }}
    >
      {reason}
    </Text>
  );
}

/** Only a browser sends files, and only there is a text an element of the page. */
function bringIntoView(text: Text | null): void {
  const element = text as unknown as Partial<Element> | null;
  element?.scrollIntoView?.({ block: 'nearest' });
}
