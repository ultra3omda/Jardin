import { Children, isValidElement, type ReactNode, type Ref } from 'react';
import {
  Text as NativeText,
  type TextProps as NativeTextProps,
  type TextStyle,
} from 'react-native';
import { toneColor, type Tone } from '../lib/tones';
import { useTheme } from '../theme';
import {
  ARABIC_LINE_HEIGHT,
  hasArabic,
  textVariants,
  type TextVariant,
} from '../tokens/typography';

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

function faceOf(variant: TextVariant, isArabic: boolean): TextStyle {
  const { fontFamily, fontWeight, fontSize, lineHeight, ...rest } = textVariants[variant];
  if (!isArabic) return { fontFamily, fontSize, lineHeight, ...rest };
  // The Arabic faces (Markazi Text, IBM Plex Sans Arabic) are not embedded yet: the phone writes with its own.
  return {
    fontWeight,
    fontSize,
    lineHeight: Math.round(lineHeight * ARABIC_LINE_HEIGHT),
    letterSpacing: 0,
  };
}

/**
 * Every text of the app: it sets the face that goes with the weight, which a bare `Text` leaves to
 * the font of the phone. The text grows with the size the person chose on their phone.
 */
export function Text({ variant = 'body', tone = 'default', style, children, ...rest }: TextProps) {
  const theme = useTheme();
  const face = faceOf(variant, hasArabic(lettersOf(children)));
  return (
    <NativeText {...rest} style={[face, FIGURES, { color: toneColor(tone, theme) }, style]}>
      {children}
    </NativeText>
  );
}
