import { Text } from '@klasso/ui-mobile';

interface NotDoneProps {
  /** "La ligne n'est pas retirée." */
  what: string;
  error: Error | null;
}

/** Says beside a button that what it does was not done, and why. */
export function NotDone({ what, error }: NotDoneProps) {
  if (!error) return null;
  return (
    <Text variant="hint" tone="negative" accessibilityRole="alert">
      {`${what} ${error.message}`}
    </Text>
  );
}
