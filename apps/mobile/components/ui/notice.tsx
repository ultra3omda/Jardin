import { Link, type LinkProps } from 'expo-router';
import type { ReactNode } from 'react';
import { Notice as SharedNotice, Tap, Text } from '@klasso/ui-mobile';

/** The meaning each tone has among those of the design system. */
const TONES = { error: 'negative', info: 'info', success: 'positive' } as const;

interface NoticeTextProps {
  tone: keyof typeof TONES;
  text: string;
}

interface NoticeProps extends NoticeTextProps {
  /** What the text leads to. */
  children?: ReactNode;
}

/** What the person has to know before going on; read out as soon as it appears. */
export function Notice({ tone, text, children }: NoticeProps) {
  return (
    <SharedNotice role={TONES[tone]} accessibilityRole="alert">
      <NoticeText tone={tone} text={text} />
      {children}
    </SharedNotice>
  );
}

/** One more sentence of a notice, after what the one before leads to. */
export function NoticeText({ tone, text }: NoticeTextProps) {
  return (
    <Text variant="hint" tone={TONES[tone]}>
      {text}
    </Text>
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
      <Tap
        accessibilityRole="link"
        onPress={onPress}
        tint="none"
        style={{ alignSelf: 'flex-start', justifyContent: 'center' }}
      >
        <Text variant="hintStrong" style={{ textDecorationLine: 'underline' }}>
          {text}
        </Text>
      </Tap>
    </Link>
  );
}
