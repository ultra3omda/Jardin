import { Link, type LinkProps } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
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

interface NoticeLinkProps extends Pick<LinkProps, 'href' | 'withAnchor'> {
  text: string;
  /** What has to be closed before the page it leads to is seen. */
  onPress?: () => void;
}

/**
 * Where a notice leads, on a line of its own: a finger needs the room. What is done before leaving
 * is given to the element and not to the link, which would then load the whole app in a browser.
 */
export function NoticeLink({ text, onPress, ...link }: NoticeLinkProps) {
  return (
    <Link {...link} asChild>
      <Pressable
        accessibilityRole="link"
        onPress={onPress}
        style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}
      >
        <Text
          style={{
            fontSize: 14,
            fontFamily: fonts.bodySemibold,
            color: colors.ink[900],
            textDecorationLine: 'underline',
          }}
        >
          {text}
        </Text>
      </Pressable>
    </Link>
  );
}
