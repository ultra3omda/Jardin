import { Children, isValidElement, type ReactNode, type Ref } from 'react';
import {
  Text as NativeText,
  type TextProps as NativeTextProps,
  type TextStyle,
} from 'react-native';
import { useArabicFaces } from '../lib/arabic-faces';
import { toneColor, type Tone } from '../lib/tones';
import { useTheme } from '../theme';
import { faceOf, writingOf, type TextVariant } from '../tokens/typography';

export type TextTone = Tone;

export interface TextProps extends NativeTextProps {
  /** The role of the text on the page, which gives its size and its weight. */
  variant?: TextVariant;
  /** What its colour says. `action` and `onAction` follow the colour of the school. */
  tone?: TextTone;
  /** The text as the phone draws it, for a screen that has to bring it into view. */
  ref?: Ref<NativeText>;
}

/** A figure keeps its width, so that a column of amounts stays aligned. */
const FIGURES: TextStyle = { fontVariant: ['tabular-nums'] };

/** The letters a text is made of, those of the texts inside it included. */
function lettersOf(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') return String(child);
      if (!isValidElement<{ children?: ReactNode }>(child)) return '';
      return lettersOf(child.props.children);
    })
    .join('');
}

/**
 * Every text of the app: it sets the face that goes with the weight, which a bare `Text` leaves to
 * the font of the phone. Arabic letters have faces of their own, which arrive after the app has
 * started: until then the phone writes them. The text grows with the size the person chose on
 * their phone.
 */
export function Text({ variant = 'body', tone = 'default', style, children, ...rest }: TextProps) {
  const theme = useTheme();
  const face = faceOf(variant, writingOf(lettersOf(children), useArabicFaces()));
  return (
    <NativeText {...rest} style={[face, FIGURES, { color: toneColor(tone, theme) }, style]}>
      {children}
    </NativeText>
  );
}
