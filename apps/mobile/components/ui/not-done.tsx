import { Text } from 'react-native';

import { PROBLEM_TEXT } from '@/lib/grades/grade-tone';

interface NotDoneProps {
  /** "La ligne n'est pas retirée." */
  what: string;
  error: Error | null;
}

/** Says beside a button that what it does was not done, and why. */
export function NotDone({ what, error }: NotDoneProps) {
  if (!error) return null;
  return (
    <Text accessibilityRole="alert" style={{ fontSize: 13, lineHeight: 19, color: PROBLEM_TEXT }}>
      {`${what} ${error.message}`}
    </Text>
  );
}
