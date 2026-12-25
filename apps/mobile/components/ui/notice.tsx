import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { colors, fonts, radius } from '@klasso/ui-mobile';

const TONES = {
  error: { background: '#fee2e2', text: '#991b1b' },
  info: { background: colors.status.info100, text: colors.status.info500 },
  success: { background: colors.status.success100, text: colors.success },
} as const;

interface NoticeProps {
  tone: keyof typeof TONES;
  text: string;
  /** What the text leads to. */
  children?: ReactNode;
}

/** What the person has to know before going on; read out as soon as it appears. */
export function Notice({ tone, text, children }: NoticeProps) {
  const { background, text: color } = TONES[tone];
  return (
    <View
      accessibilityRole="alert"
      style={{ backgroundColor: background, borderRadius: radius.md, padding: 12 }}
    >
      <Text style={{ color, fontSize: 13, fontFamily: fonts.body }}>{text}</Text>
      {children}
    </View>
  );
}
